import { useState, useEffect, useCallback } from 'react';
import { supabase } from './lib/supabase';
import PasswordGate from './components/PasswordGate';
import Navbar from './components/Navbar';
import FileList from './components/FileList';
import FileViewer from './components/FileViewer';
import ChangePasswordModal from './components/ChangePasswordModal';
import CreateFolderModal from './components/CreateFolderModal';
import './App.css';

function App() {
  const [isUnlocked, setIsUnlocked] = useState(false);
  const [files, setFiles] = useState([]);
  const [folders, setFolders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [viewingFile, setViewingFile] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [currentFolderId, setCurrentFolderId] = useState(null);
  const [showChangePassword, setShowChangePassword] = useState(false);
  const [showCreateFolder, setShowCreateFolder] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState('');

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      // Fetch folders
      const { data: folderData } = await supabase
        .from('folders')
        .select('*')
        .order('created_at', { ascending: false });
      setFolders(folderData || []);

      // Fetch files (filtered by current folder)
      let query = supabase.from('files').select('*').order('upload_date', { ascending: false });
      if (currentFolderId) {
        query = query.eq('folder_id', currentFolderId);
      } else {
        query = query.is('folder_id', null);
      }
      const { data: fileData } = await query;
      setFiles(fileData || []);
    } catch (err) {
      console.error('Error fetching data:', err);
    } finally {
      setLoading(false);
    }
  }, [currentFolderId]);

  useEffect(() => {
    if (isUnlocked) fetchData();
  }, [isUnlocked, fetchData]);

  const handleUploadFiles = async (fileList) => {
    if (!fileList || fileList.length === 0) return;
    setUploading(true);

    for (let i = 0; i < fileList.length; i++) {
      const file = fileList[i];
      setUploadProgress(`Uploading ${i + 1} of ${fileList.length}: ${file.name}`);
      try {
        const timestamp = Date.now();
        const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
        const filePath = `${timestamp}_${safeName}`;

        const { error: uploadError } = await supabase.storage
          .from('files')
          .upload(filePath, file, { contentType: file.type, upsert: false });
        if (uploadError) throw uploadError;

        const { data: urlData } = supabase.storage.from('files').getPublicUrl(filePath);
        const insertData = {
          file_name: file.name,
          file_type: file.type || 'application/octet-stream',
          file_size: file.size,
          file_url: urlData.publicUrl,
        };
        if (currentFolderId) insertData.folder_id = currentFolderId;

        const { error: dbError } = await supabase.from('files').insert(insertData);
        if (dbError) throw dbError;
      } catch (err) {
        console.error(`Failed to upload ${file.name}:`, err);
        setUploadProgress(`Error: ${file.name} - ${err.message}`);
        await new Promise((r) => setTimeout(r, 2000));
      }
    }

    setUploading(false);
    setUploadProgress('');
    fetchData();
  };

  if (!isUnlocked) {
    return <PasswordGate onUnlock={() => setIsUnlocked(true)} />;
  }

  return (
    <div className="app-container">
      <Navbar
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        onUploadFiles={handleUploadFiles}
        onCreateFolder={() => setShowCreateFolder(true)}
        onChangePassword={() => setShowChangePassword(true)}
        onLock={() => setIsUnlocked(false)}
      />

      <main className="app-content">
        {/* Upload progress bar */}
        {uploading && (
          <div className="upload-banner">
            <div className="upload-spinner" />
            <span>{uploadProgress}</span>
          </div>
        )}

        {/* Drop zone (shown when dragging) */}
        <div
          className="drop-overlay"
          id="drop-overlay"
          onDragOver={(e) => { e.preventDefault(); e.currentTarget.classList.add('drop-overlay-active'); }}
          onDragLeave={(e) => { e.preventDefault(); e.currentTarget.classList.remove('drop-overlay-active'); }}
          onDrop={(e) => { e.preventDefault(); e.currentTarget.classList.remove('drop-overlay-active'); handleUploadFiles(Array.from(e.dataTransfer.files)); }}
        />

        <FileList
          files={files}
          folders={folders}
          loading={loading}
          onRefresh={fetchData}
          onView={(file) => setViewingFile(file)}
          currentFolderId={currentFolderId}
          onFolderOpen={(id) => setCurrentFolderId(id)}
          onFolderBack={() => setCurrentFolderId(null)}
          searchQuery={searchQuery}
        />
      </main>

      {viewingFile && <FileViewer file={viewingFile} onClose={() => setViewingFile(null)} />}
      {showChangePassword && <ChangePasswordModal onClose={() => setShowChangePassword(false)} />}
      {showCreateFolder && (
        <CreateFolderModal
          onClose={() => setShowCreateFolder(false)}
          onCreated={fetchData}
        />
      )}
    </div>
  );
}

export default App;
