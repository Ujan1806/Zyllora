import React, { useState, useEffect, useRef } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  ZoomIn,
  ZoomOut,
  Maximize2,
  Minimize2,
  Download,
  FileText,
  Eye,
  Loader2,
  AlertCircle,
  RefreshCw,
  Search,
  BookOpen,
} from 'lucide-react';
import { apiClient } from '../services/api';

export const PdfViewer = ({
  documentId,
  documentTitle = 'Academic Document',
  totalPages = 1,
  targetPage = 1,
  highlightExcerpt = '',
  token,
  onPageChange,
}) => {
  const [currentPage, setCurrentPage] = useState(targetPage || 1);
  const [pageInput, setPageInput] = useState(String(targetPage || 1));
  const [blobUrl, setBlobUrl] = useState(null);
  const [loadingPdf, setLoadingPdf] = useState(true);
  const [pdfError, setPdfError] = useState('');

  // View mode: 'native' (embedded PDF iframe/object) or 'extracted' (PyMuPDF text)
  const [viewMode, setViewMode] = useState('native');

  // Extracted text mode state
  const [extractedPage, setExtractedPage] = useState(null);
  const [loadingExtracted, setLoadingExtracted] = useState(false);

  // Zoom scale for extracted mode
  const [zoomLevel, setZoomLevel] = useState(100);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const viewerContainerRef = useRef(null);

  // Fetch the PDF blob
  useEffect(() => {
    if (!documentId || !token) {
      setLoadingPdf(false);
      return;
    }

    let active = true;
    let url = null;
    setLoadingPdf(true);
    setPdfError('');

    apiClient
      .fetchDocumentFileBlob(documentId, token)
      .then((blob) => {
        if (!active) return;
        url = URL.createObjectURL(blob);
        setBlobUrl(url);
      })
      .catch((err) => {
        if (!active) return;
        console.warn('Could not load native PDF blob:', err);
        setPdfError(err.message || 'Unable to stream PDF file directly. Switching to extracted text mode.');
        setViewMode('extracted');
      })
      .finally(() => {
        if (active) setLoadingPdf(false);
      });

    return () => {
      active = false;
      if (url) {
        URL.revokeObjectURL(url);
      }
    };
  }, [documentId, token]);

  // Sync targetPage prop updates (e.g. user clicks on citation [Page 4])
  useEffect(() => {
    if (targetPage && targetPage >= 1) {
      setCurrentPage(targetPage);
      setPageInput(String(targetPage));
    }
  }, [targetPage]);

  // Load extracted page text when in 'extracted' mode or when page changes
  useEffect(() => {
    if (viewMode === 'extracted' && documentId && token) {
      setLoadingExtracted(true);
      apiClient
        .getDocumentPage(documentId, currentPage, token)
        .then((data) => {
          setExtractedPage(data);
        })
        .catch((err) => {
          console.warn('Failed to load page text:', err);
        })
        .finally(() => {
          setLoadingExtracted(false);
        });
    }
  }, [viewMode, currentPage, documentId, token]);

  // Notify parent of page change
  const handlePageChange = (newPage) => {
    const clamped = Math.max(1, Math.min(totalPages || 1, newPage));
    setCurrentPage(clamped);
    setPageInput(String(clamped));
    if (onPageChange) {
      onPageChange(clamped);
    }
  };

  const handlePageInputSubmit = (e) => {
    e.preventDefault();
    const parsed = parseInt(pageInput, 10);
    if (!isNaN(parsed) && parsed >= 1 && parsed <= (totalPages || 1)) {
      handlePageChange(parsed);
    } else {
      setPageInput(String(currentPage));
    }
  };

  const toggleFullscreen = () => {
    if (!viewerContainerRef.current) return;
    if (!document.fullscreenElement) {
      viewerContainerRef.current.requestFullscreen().catch((err) => {
        console.warn('Error enabling fullscreen:', err);
      });
      setIsFullscreen(true);
    } else {
      document.exitFullscreen();
      setIsFullscreen(false);
    }
  };

  const handleDownload = () => {
    if (!blobUrl) return;
    const a = document.createElement('a');
    a.href = blobUrl;
    a.download = documentTitle.endsWith('.pdf') ? documentTitle : `${documentTitle}.pdf`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  return (
    <div
      ref={viewerContainerRef}
      className={`flex flex-col h-full bg-slate-950 border border-slate-900 rounded-2xl overflow-hidden shadow-xl ${
        isFullscreen ? 'p-4' : ''
      }`}
    >
      {/* Top Toolbar */}
      <div className="h-12 bg-slate-900/90 border-b border-slate-800 px-3 sm:px-4 flex items-center justify-between flex-shrink-0 z-10 text-xs text-slate-300">
        {/* Left: View Mode Toggle & Title */}
        <div className="flex items-center space-x-2 truncate">
          <div className="flex items-center bg-slate-950 rounded-lg p-0.5 border border-slate-800">
            <button
              onClick={() => setViewMode('native')}
              disabled={!blobUrl && loadingPdf}
              className={`px-2.5 py-1 rounded-md font-medium flex items-center gap-1 transition-colors ${
                viewMode === 'native'
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
              title="Native PDF rendering"
            >
              <Eye className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">PDF</span>
            </button>
            <button
              onClick={() => setViewMode('extracted')}
              className={`px-2.5 py-1 rounded-md font-medium flex items-center gap-1 transition-colors ${
                viewMode === 'extracted'
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
              title="Extracted text view"
            >
              <FileText className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Text</span>
            </button>
          </div>

          <span className="text-slate-700 hidden md:inline">|</span>
          <span className="font-medium text-slate-200 truncate max-w-[120px] sm:max-w-xs hidden md:inline">
            {documentTitle}
          </span>
        </div>

        {/* Center: Page Controls */}
        <div className="flex items-center space-x-1.5">
          <button
            onClick={() => handlePageChange(currentPage - 1)}
            disabled={currentPage <= 1}
            className="p-1 rounded-lg bg-slate-950 border border-slate-800 text-slate-400 hover:text-white disabled:opacity-30 disabled:hover:text-slate-400 transition-colors"
            title="Previous page"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>

          <form onSubmit={handlePageInputSubmit} className="flex items-center space-x-1">
            <input
              type="text"
              value={pageInput}
              onChange={(e) => setPageInput(e.target.value)}
              onBlur={handlePageInputSubmit}
              className="w-10 text-center py-0.5 rounded bg-slate-950 border border-slate-800 text-white font-mono text-xs focus:outline-none focus:border-indigo-500"
            />
            <span className="text-slate-500 font-mono text-xs">/ {totalPages || 1}</span>
          </form>

          <button
            onClick={() => handlePageChange(currentPage + 1)}
            disabled={currentPage >= (totalPages || 1)}
            className="p-1 rounded-lg bg-slate-950 border border-slate-800 text-slate-400 hover:text-white disabled:opacity-30 disabled:hover:text-slate-400 transition-colors"
            title="Next page"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        {/* Right: Zoom & Download */}
        <div className="flex items-center space-x-1">
          {viewMode === 'extracted' && (
            <div className="hidden sm:flex items-center space-x-1 mr-1">
              <button
                onClick={() => setZoomLevel((z) => Math.max(70, z - 10))}
                className="p-1 rounded hover:bg-slate-800 text-slate-400 hover:text-white"
                title="Zoom out"
              >
                <ZoomOut className="w-3.5 h-3.5" />
              </button>
              <span className="text-[10px] text-slate-400 font-mono w-9 text-center">
                {zoomLevel}%
              </span>
              <button
                onClick={() => setZoomLevel((z) => Math.min(160, z + 10))}
                className="p-1 rounded hover:bg-slate-800 text-slate-400 hover:text-white"
                title="Zoom in"
              >
                <ZoomIn className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {blobUrl && (
            <button
              onClick={handleDownload}
              className="p-1.5 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-indigo-300 transition-colors"
              title="Download PDF"
            >
              <Download className="w-3.5 h-3.5" />
            </button>
          )}

          <button
            onClick={toggleFullscreen}
            className="p-1.5 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-white transition-colors"
            title={isFullscreen ? 'Exit fullscreen' : 'Fullscreen'}
          >
            {isFullscreen ? (
              <Minimize2 className="w-3.5 h-3.5" />
            ) : (
              <Maximize2 className="w-3.5 h-3.5" />
            )}
          </button>
        </div>
      </div>

      {/* Main Viewer Body */}
      <div className="flex-1 min-h-0 relative bg-slate-950 flex flex-col items-center justify-center overflow-hidden">
        {loadingPdf && !blobUrl && viewMode === 'native' && (
          <div className="flex flex-col items-center justify-center p-8 space-y-3 text-slate-400 text-xs">
            <Loader2 className="w-6 h-6 animate-spin text-indigo-400" />
            <p>Loading document from secure storage...</p>
          </div>
        )}

        {/* NATIVE PDF VIEW */}
        {viewMode === 'native' && blobUrl && (
          <div className="w-full h-full relative">
            <iframe
              key={`pdf-frame-${currentPage}`}
              src={`${blobUrl}#page=${currentPage}&navpanes=0&toolbar=1`}
              title={documentTitle}
              className="w-full h-full border-0 bg-slate-900"
            />
          </div>
        )}

        {/* Fallback if native PDF cannot be rendered */}
        {viewMode === 'native' && !blobUrl && !loadingPdf && (
          <div className="flex flex-col items-center justify-center p-6 text-center max-w-sm space-y-3">
            <AlertCircle className="w-8 h-8 text-amber-400" />
            <p className="text-xs text-slate-300">
              {pdfError || 'Direct PDF preview is not supported in this browser environment.'}
            </p>
            <button
              onClick={() => setViewMode('extracted')}
              className="px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-medium text-xs transition-colors"
            >
              Switch to Extracted Page View
            </button>
          </div>
        )}

        {/* EXTRACTED TEXT VIEW */}
        {viewMode === 'extracted' && (
          <div className="w-full h-full overflow-y-auto p-4 sm:p-6 flex flex-col items-center">
            {loadingExtracted ? (
              <div className="flex flex-col items-center justify-center h-full space-y-2 text-slate-400 text-xs">
                <Loader2 className="w-5 h-5 animate-spin text-indigo-400" />
                <p>Retrieving page {currentPage} text...</p>
              </div>
            ) : extractedPage ? (
              <div
                className="w-full max-w-3xl bg-slate-900/90 border border-slate-800 rounded-2xl p-6 sm:p-8 shadow-2xl transition-all"
                style={{ fontSize: `${(zoomLevel / 100) * 0.875}rem` }}
              >
                {/* Header with stats */}
                <div className="flex items-center justify-between pb-4 mb-4 border-b border-slate-800 text-xs text-slate-400">
                  <div className="flex items-center space-x-2">
                    <span className="font-semibold text-white">Page {currentPage}</span>
                    <span>•</span>
                    <span>{extractedPage.char_count || 0} characters</span>
                  </div>

                  {extractedPage.warning && (
                    <span className="text-amber-400 text-[11px] bg-amber-500/10 px-2 py-0.5 rounded-full border border-amber-500/20">
                      {extractedPage.warning}
                    </span>
                  )}
                </div>

                {/* Highlight banner if citation excerpt matches */}
                {highlightExcerpt && (
                  <div className="mb-4 p-3 rounded-xl bg-indigo-950/40 border border-indigo-500/30 text-indigo-200 text-xs">
                    <span className="font-semibold block text-[10px] uppercase tracking-wider text-indigo-400 mb-0.5">
                      Cited In AI Explanation:
                    </span>
                    <p className="italic">"{highlightExcerpt}"</p>
                  </div>
                )}

                {/* Formatted Text Content */}
                <div className="text-slate-200 font-sans leading-relaxed whitespace-pre-wrap select-text">
                  {extractedPage.content ? (
                    extractedPage.content
                  ) : (
                    <div className="text-center py-12 text-slate-500">
                      <BookOpen className="w-8 h-8 mx-auto mb-2 opacity-40" />
                      <p>No extractable text found on Page {currentPage}.</p>
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center h-full text-slate-400 text-xs space-y-2">
                <AlertCircle className="w-6 h-6 text-slate-500" />
                <p>Unable to load text for Page {currentPage}.</p>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
