import { useState } from 'react';
import { supabase } from '../lib/supabase';

export default function Upload({ folderId, onUploadComplete }) {
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState('');

  const handleFiles = async (files) => {
    if (!files || files.length === 0) return;
    setUploading(true);

    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      setUploadProgress(`Uploading ${i + 1} of ${files.length}: ${file.name}`);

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
        if (folderId) insertData.folder_id = folderId;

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
    onUploadComplete();
  };

  // Expose handleFiles for external callers (Navbar)
  Upload.handleFilesRef = handleFiles;

  return { uploading, uploadProgress, handleFiles };
}
