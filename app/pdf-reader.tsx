"use client";

import { FileText, FolderOpen, X } from "lucide-react";
import dynamic from "next/dynamic";
import { useCallback, useEffect, useRef, useState } from "react";

const PdfViewer = dynamic(
  () => import("@/components/extend/pdf-viewer").then(({ PDFViewer }) => PDFViewer),
  {
    ssr: false,
    loading: () => <p className="reader-loading" role="status">Loading PDF viewer…</p>,
  },
);

type OpenDocument = {
  name: string;
  url: string;
};

export function PdfReader() {
  const [document, setDocument] = useState<OpenDocument>();
  const [error, setError] = useState("");
  const [isDragging, setIsDragging] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const openButton = useRef<HTMLButtonElement>(null);
  const restoreFocus = useRef(false);
  const latestRequest = useRef(0);
  const activeUrl = useRef<string>(null);
  const documentUrl = document?.url;

  const releaseDocument = useCallback(() => {
    latestRequest.current++;
    if (activeUrl.current) URL.revokeObjectURL(activeUrl.current);
    activeUrl.current = null;
  }, []);

  const openFiles = useCallback(async (files: readonly File[]) => {
    const request = ++latestRequest.current;
    const [file] = files;
    setError("");

    if (!file || files.length !== 1) {
      setError("Choose one PDF at a time.");
      return;
    }

    try {
      const header = await file.slice(0, 1024).text();
      if (request !== latestRequest.current) return;

      if (!header.includes("%PDF-")) {
        setError("This file is not a PDF. Choose a PDF to open.");
        return;
      }

      const url = URL.createObjectURL(file);
      if (activeUrl.current) URL.revokeObjectURL(activeUrl.current);
      activeUrl.current = url;
      setDocument({ name: file.name, url });
    } catch {
      if (request === latestRequest.current) {
        setError("This file could not be read. Try opening it again.");
      }
    }
  }, []);

  useEffect(() => releaseDocument, [releaseDocument]);

  useEffect(() => {
    if (!documentUrl && restoreFocus.current) {
      restoreFocus.current = false;
      openButton.current?.focus();
    }
  }, [documentUrl]);

  useEffect(() => {
    let dragDepth = 0;
    const isFileDrag = (event: DragEvent) => event.dataTransfer?.types.includes("Files");
    const resetDrag = () => {
      dragDepth = 0;
      setIsDragging(false);
    };
    const onDragEnter = (event: DragEvent) => {
      if (!isFileDrag(event)) return;
      event.preventDefault();
      dragDepth++;
      setIsDragging(true);
    };
    const onDragOver = (event: DragEvent) => {
      if (!event.dataTransfer || !isFileDrag(event)) return;
      event.preventDefault();
      event.dataTransfer.dropEffect = "copy";
    };
    const onDragLeave = () => {
      if (!dragDepth) return;
      if (--dragDepth === 0) resetDrag();
    };
    const onDrop = (event: DragEvent) => {
      if (!isFileDrag(event)) return;
      event.preventDefault();
      resetDrag();
      void openFiles(Array.from(event.dataTransfer?.files ?? []));
    };

    window.addEventListener("dragenter", onDragEnter);
    window.addEventListener("dragover", onDragOver);
    window.addEventListener("dragleave", onDragLeave);
    window.addEventListener("dragend", resetDrag);
    window.addEventListener("drop", onDrop);
    window.addEventListener("blur", resetDrag);
    return () => {
      window.removeEventListener("dragenter", onDragEnter);
      window.removeEventListener("dragover", onDragOver);
      window.removeEventListener("dragleave", onDragLeave);
      window.removeEventListener("dragend", resetDrag);
      window.removeEventListener("drop", onDrop);
      window.removeEventListener("blur", resetDrag);
    };
  }, [openFiles]);

  function closeDocument() {
    releaseDocument();
    restoreFocus.current = true;
    setError("");
    setDocument(undefined);
  }

  return (
    <div className="reader-shell">
      <header className="reader-header">
        <div className="reader-brand">
          <span className="reader-brand-icon"><FileText size={16} aria-hidden="true" /></span>
          <span>Reader0</span>
        </div>
        {document && (
          <div className="reader-document">
            <span className="reader-filename" title={document.name}>{document.name}</span>
            <button className="reader-close" type="button" onClick={closeDocument} aria-label="Close PDF" title="Close PDF">
              <X size={17} aria-hidden="true" />
            </button>
          </div>
        )}
      </header>
      <main className="reader-main" aria-label="PDF reader">
        <input
          ref={input}
          type="file"
          accept="application/pdf,.pdf"
          hidden
          onChange={(event) => {
            const files = Array.from(event.currentTarget.files ?? []);
            event.currentTarget.value = "";
            if (files.length) void openFiles(files);
          }}
        />
        {document ? (
          <div className="reader-view">
            {error && <p className="reader-view-error" role="alert">{error}</p>}
            <div className="reader-viewer">
              <PdfViewer
                key={document.url}
                src={document.url}
                fileName={document.name}
                defaultZoom="fit-page"
                onOpenFile={(file) => void openFiles([file])}
              />
            </div>
          </div>
        ) : (
          <div className="reader-empty">
            <section className="reader-drop" data-dragging={isDragging}>
              <span className="reader-drop-icon"><FileText size={26} strokeWidth={1.5} aria-hidden="true" /></span>
              <h1>Open a PDF</h1>
              <p>Drop a PDF here or choose a file.</p>
              <button className="reader-open" ref={openButton} type="button" onClick={() => input.current?.click()}>
                <FolderOpen size={16} aria-hidden="true" />
                Open PDF
              </button>
              {error && <p className="reader-empty-error" role="alert">{error}</p>}
            </section>
            <p className="reader-privacy">Files stay in your browser.</p>
          </div>
        )}
        {isDragging && document && (
          <div className="reader-drop-overlay" aria-hidden="true">Drop a PDF to open it</div>
        )}
      </main>
    </div>
  );
}
