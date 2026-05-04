import { useState, useEffect } from 'react';

export default function FileViewer({ file, onClose }) {
  const [textContent, setTextContent] = useState('');
  const [loadingText, setLoadingText] = useState(false);

  const isImage = file.file_type?.startsWith('image/');
  const isPdf = file.file_type?.includes('pdf');
  const isText =
    file.file_type?.includes('text') ||
    file.file_type?.includes('plain') ||
    file.file_type?.includes('json') ||
    file.file_type?.includes('javascript') ||
    file.file_type?.includes('css') ||
    file.file_type?.includes('html') ||
    file.file_type?.includes('xml') ||
    file.file_type?.includes('csv');

  useEffect(() => {
    if (isText) {
      setLoadingText(true);
      fetch(file.file_url)
        .then((res) => res.text())
        .then((text) => {
          setTextContent(text);
          setLoadingText(false);
        })
        .catch(() => {
          setTextContent('Failed to load file content.');
          setLoadingText(false);
        });
    }
  }, [file.file_url, isText]);

  // Close on Escape key
  useEffect(() => {
    const handleKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [onClose]);

  return (
    <div className="viewer-overlay" onClick={onClose} id="file-viewer-overlay">
      <div className="viewer-container" onClick={(e) => e.stopPropagation()}>
        <div className="viewer-header">
          <h3 className="viewer-title" title={file.file_name}>
            {file.file_name}
          </h3>
          <button className="viewer-close" onClick={onClose} id="viewer-close-button">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <line x1="18" y1="6" x2="6" y2="18" />
              <line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>
        </div>
        <div className="viewer-body">
          {isImage && (
            <img
              src={file.file_url}
              alt={file.file_name}
              className="viewer-image"
            />
          )}
          {isPdf && (
            <iframe
              src={file.file_url}
              className="viewer-pdf"
              title={file.file_name}
            />
          )}
          {isText && (
            <div className="viewer-text-wrapper">
              {loadingText ? (
                <div className="viewer-loading">
                  <div className="upload-spinner" />
                  <p>Loading content...</p>
                </div>
              ) : (
                <pre className="viewer-text">{textContent}</pre>
              )}
            </div>
          )}
          {!isImage && !isPdf && !isText && (
            <div className="viewer-unsupported">
              <div className="unsupported-icon">📄</div>
              <h4>Preview not available</h4>
              <p>This file type cannot be previewed in the browser.</p>
              <a
                href={file.file_url}
                target="_blank"
                rel="noopener noreferrer"
                className="viewer-download-link"
              >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                  <polyline points="7,10 12,15 17,10" />
                  <line x1="12" y1="15" x2="12" y2="3" />
                </svg>
                Download File
              </a>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
