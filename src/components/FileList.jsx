import { useState } from 'react';
import { supabase } from '../lib/supabase';

function getFileIcon(type) {
  if (!type) return '📁';
  if (type.startsWith('image/')) return '🖼️';
  if (type.includes('pdf')) return '📕';
  if (type.includes('word') || type.includes('doc')) return '📘';
  if (type.includes('text') || type.includes('plain')) return '📝';
  if (type.includes('json')) return '📋';
  if (type.includes('zip') || type.includes('rar') || type.includes('archive')) return '📦';
  if (type.includes('video')) return '🎬';
  if (type.includes('audio')) return '🎵';
  if (type.includes('sheet') || type.includes('csv') || type.includes('excel')) return '📊';
  return '📄';
}

function formatFileSize(bytes) {
  if (bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
}

function formatDate(dateStr) {
  const d = new Date(dateStr);
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}

function getFileExtension(name) {
  const parts = name.split('.');
  return parts.length > 1 ? parts.pop().toUpperCase() : '—';
}

export default function FileList({ files, folders, loading, onRefresh, onView, currentFolderId, onFolderOpen, onFolderBack, searchQuery }) {
  const [deletingId, setDeletingId] = useState(null);
  const [deletingFolderId, setDeletingFolderId] = useState(null);
  const [renamingId, setRenamingId] = useState(null);
  const [renameValue, setRenameValue] = useState('');
  const [fileToDelete, setFileToDelete] = useState(null);
  const [folderToDelete, setFolderToDelete] = useState(null);

  const filteredFiles = searchQuery
    ? files.filter((f) => f.file_name.toLowerCase().includes(searchQuery.toLowerCase()))
    : files;

  const filteredFolders = searchQuery
    ? folders.filter((f) => f.name.toLowerCase().includes(searchQuery.toLowerCase()))
    : folders;

  const handleDelete = (file) => {
    setFileToDelete(file);
  };

  const confirmDeleteFile = async () => {
    if (!fileToDelete) return;
    const file = fileToDelete;
    
    setDeletingId(file.id);
    setFileToDelete(null);
    try {
      // Extract storage path: everything after /public/files/
      const marker = '/storage/v1/object/public/files/';
      const idx = file.file_url.indexOf(marker);
      const storagePath = idx !== -1
        ? decodeURIComponent(file.file_url.substring(idx + marker.length))
        : null;

      // Delete from database first
      const { error: dbErr } = await supabase.from('files').delete().eq('id', file.id);
      if (dbErr) {
        console.error('DB delete error:', dbErr);
        throw dbErr;
      }

      // Then delete from storage
      if (storagePath) {
        await supabase.storage.from('files').remove([storagePath]);
      }

      onRefresh();
    } catch (err) {
      console.error('Delete failed:', err);
      alert('Failed to delete file: ' + (err.message || JSON.stringify(err)));
      onRefresh();
    } finally {
      setDeletingId(null);
    }
  };

  const handleDeleteFolder = (folder) => {
    setFolderToDelete(folder);
  };

  const confirmDeleteFolder = async () => {
    if (!folderToDelete) return;
    const folder = folderToDelete;
    
    setDeletingFolderId(folder.id);
    setFolderToDelete(null);
    try {
      await supabase.from('folders').delete().eq('id', folder.id);
      onRefresh();
    } catch (err) {
      console.error('Delete folder failed:', err);
    } finally {
      setDeletingFolderId(null);
    }
  };

  const startRename = (id, currentName) => {
    setRenamingId(id);
    setRenameValue(currentName);
  };

  const cancelRename = () => {
    setRenamingId(null);
    setRenameValue('');
  };

  const handleRenameFile = async (file) => {
    const trimmed = renameValue.trim();
    if (!trimmed || trimmed === file.file_name) { cancelRename(); return; }
    try {
      const { error } = await supabase.from('files').update({ file_name: trimmed }).eq('id', file.id);
      if (error) throw error;
      onRefresh();
    } catch (err) {
      alert('Rename failed: ' + err.message);
    }
    cancelRename();
  };

  const handleRenameFolder = async (folder) => {
    const trimmed = renameValue.trim();
    if (!trimmed || trimmed === folder.name) { cancelRename(); return; }
    try {
      const { error } = await supabase.from('folders').update({ name: trimmed }).eq('id', folder.id);
      if (error) throw error;
      onRefresh();
    } catch (err) {
      alert('Rename failed: ' + err.message);
    }
    cancelRename();
  };

  const handleDownload = (file) => {
    const a = document.createElement('a');
    a.href = file.file_url;
    a.download = file.file_name;
    a.target = '_blank';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const canPreview = (type) =>
    type?.startsWith('image/') || type?.includes('pdf') || type?.includes('text') ||
    type?.includes('plain') || type?.includes('json') || type?.includes('javascript') ||
    type?.includes('css') || type?.includes('html') || type?.includes('xml') || type?.includes('csv');

  if (loading) {
    return (
      <div className="file-list-section">
        <h2 className="section-title">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/></svg>
          My Files
        </h2>
        <div className="file-grid">
          {[1,2,3,4,5,6].map((i) => (
            <div key={i} className="file-card file-card-skeleton">
              <div className="skeleton skeleton-icon" /><div className="skeleton skeleton-text-lg" />
              <div className="skeleton skeleton-text-sm" /><div className="skeleton skeleton-text-sm" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  const showEmpty = filteredFiles.length === 0 && filteredFolders.length === 0 && !currentFolderId;
  const showEmptyFolder = filteredFiles.length === 0 && currentFolderId;

  return (
    <div className="file-list-section">
      <div className="section-header">
        <div className="section-title-row">
          {currentFolderId && (
            <button className="back-button" onClick={onFolderBack} title="Go back">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <line x1="19" y1="12" x2="5" y2="12" /><polyline points="12,19 5,12 12,5" />
              </svg>
            </button>
          )}
          <h2 className="section-title">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/></svg>
            {currentFolderId ? (folders.find(f => f.id === currentFolderId)?.name || 'Folder') : 'My Files'}
            {(filteredFiles.length + filteredFolders.length) > 0 && (
              <span className="file-count">{filteredFiles.length + filteredFolders.length}</span>
            )}
          </h2>
        </div>
        <button className="refresh-button" onClick={onRefresh} title="Refresh" id="refresh-button">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <polyline points="23,4 23,10 17,10" /><polyline points="1,20 1,14 7,14" />
            <path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15" />
          </svg>
        </button>
      </div>

      {searchQuery && (
        <p className="search-results-info">
          Showing results for "<strong>{searchQuery}</strong>" — {filteredFiles.length + filteredFolders.length} found
        </p>
      )}

      {showEmpty && !searchQuery && (
        <div className="empty-state">
          <div className="empty-icon">
            <svg width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1"><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/></svg>
          </div>
          <h3 className="empty-title">No files yet</h3>
          <p className="empty-text">Upload your first file to get started</p>
        </div>
      )}

      {searchQuery && filteredFiles.length === 0 && filteredFolders.length === 0 && (
        <div className="empty-state">
          <h3 className="empty-title">No results found</h3>
          <p className="empty-text">Try a different search term</p>
        </div>
      )}

      <div className="file-grid">
        {/* Folders (only shown at root level and when not in search) */}
        {!currentFolderId && filteredFolders.map((folder, index) => (
          <div
            key={folder.id}
            className={`file-card folder-card ${deletingFolderId === folder.id ? 'file-card-deleting' : ''}`}
            style={{ animationDelay: `${index * 0.05}s` }}
            onClick={() => onFolderOpen(folder.id)}
          >
            <div className="file-card-header">
              <span className="file-icon" style={{ fontSize: '2rem' }}>📂</span>
              <span className="file-ext folder-badge">FOLDER</span>
            </div>
            {renamingId === folder.id ? (
              <div className="rename-inline" onClick={(e) => e.stopPropagation()}>
                <input className="rename-input" value={renameValue} onChange={(e) => setRenameValue(e.target.value)}
                  onKeyDown={(e) => { if (e.key === 'Enter') handleRenameFolder(folder); if (e.key === 'Escape') cancelRename(); }}
                  autoFocus />
                <div className="rename-actions">
                  <button className="rename-save" onClick={() => handleRenameFolder(folder)}>✓</button>
                  <button className="rename-cancel" onClick={cancelRename}>✕</button>
                </div>
              </div>
            ) : (
              <h3 className="file-name" title={folder.name}>{folder.name}</h3>
            )}
            <div className="file-meta">
              <span className="file-date">{formatDate(folder.created_at)}</span>
            </div>
            <div className="file-actions">
              <button className="action-btn action-open" onClick={(e) => { e.stopPropagation(); onFolderOpen(folder.id); }} title="Open">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/></svg>
              </button>
              <button className="action-btn action-rename" onClick={(e) => { e.stopPropagation(); startRename(folder.id, folder.name); }} title="Rename">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
              </button>
              <button className="action-btn action-delete" onClick={(e) => { e.stopPropagation(); handleDeleteFolder(folder); }} title="Delete" disabled={deletingFolderId === folder.id}>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="3,6 5,6 21,6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
              </button>
            </div>
          </div>
        ))}

        {/* Files */}
        {filteredFiles.map((file, index) => (
          <div
            key={file.id}
            className={`file-card ${deletingId === file.id ? 'file-card-deleting' : ''}`}
            style={{ animationDelay: `${(filteredFolders.length + index) * 0.05}s` }}
          >
            <div className="file-card-header">
              <span className="file-icon">{getFileIcon(file.file_type)}</span>
              <span className="file-ext">{getFileExtension(file.file_name)}</span>
            </div>
            {renamingId === file.id ? (
              <div className="rename-inline">
                <input className="rename-input" value={renameValue} onChange={(e) => setRenameValue(e.target.value)}
                  onKeyDown={(e) => { if (e.key === 'Enter') handleRenameFile(file); if (e.key === 'Escape') cancelRename(); }}
                  autoFocus />
                <div className="rename-actions">
                  <button className="rename-save" onClick={() => handleRenameFile(file)}>✓</button>
                  <button className="rename-cancel" onClick={cancelRename}>✕</button>
                </div>
              </div>
            ) : (
              <h3 className="file-name" title={file.file_name}>{file.file_name}</h3>
            )}
            <div className="file-meta">
              <span className="file-size">{formatFileSize(file.file_size)}</span>
              <span className="file-date">{formatDate(file.upload_date)}</span>
            </div>
            <div className="file-actions">
              {canPreview(file.file_type) && (
                <button className="action-btn action-view" onClick={() => onView(file)} title="Preview">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>
                </button>
              )}
              <button className="action-btn action-open" onClick={() => window.open(file.file_url, '_blank')} title="Open in new tab">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15,3 21,3 21,9"/><line x1="10" y1="14" x2="21" y2="3"/></svg>
              </button>
              <button className="action-btn action-download" onClick={() => handleDownload(file)} title="Download">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7,10 12,15 17,10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
              </button>
              <button className="action-btn action-rename" onClick={() => startRename(file.id, file.file_name)} title="Rename">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
              </button>
              <button className="action-btn action-delete" onClick={() => handleDelete(file)} title="Delete" disabled={deletingId === file.id}>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="3,6 5,6 21,6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
              </button>
            </div>
          </div>
        ))}
      </div>

      {showEmptyFolder && !searchQuery && (
        <div className="empty-state">
          <h3 className="empty-title">This folder is empty</h3>
          <p className="empty-text">Upload files to this folder using the Upload button</p>
        </div>
      )}

      {/* Custom Delete Confirmation Modal */}
      {(fileToDelete || folderToDelete) && (
        <div className="modal-overlay" onClick={() => { setFileToDelete(null); setFolderToDelete(null); }}>
          <div className="modal-container modal-sm" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <h3 style={{ color: 'var(--danger)' }}>Confirm Delete</h3>
              <button className="modal-close" onClick={() => { setFileToDelete(null); setFolderToDelete(null); }}>
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
                </svg>
              </button>
            </div>
            <div className="modal-body">
              <p>
                Are you sure you want to delete{' '}
                <strong style={{ color: 'var(--text-primary)' }}>{fileToDelete ? fileToDelete.file_name : folderToDelete.name}</strong>?
                {folderToDelete && <><br /><br /><small style={{color: 'var(--text-muted)'}}>This will also delete all files inside the folder.</small></>}
              </p>
            </div>
            <div className="modal-footer">
              <button 
                type="button"
                className="btn-secondary" 
                onClick={() => { setFileToDelete(null); setFolderToDelete(null); }}
              >
                Cancel
              </button>
              <button 
                type="button"
                className="btn-primary" 
                style={{ background: 'var(--danger)', color: '#fff', borderColor: 'var(--danger)', boxShadow: '0 4px 16px rgba(239,68,68,0.3)' }}
                onClick={fileToDelete ? confirmDeleteFile : confirmDeleteFolder}
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
