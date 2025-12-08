import { useState } from 'react';

interface RulebookViewerProps {
  isOpen: boolean;
  onClose: () => void;
}

export function RulebookViewer({ isOpen, onClose }: RulebookViewerProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [activeDocument, setActiveDocument] = useState<'rules' | 'clarifications' | 'discordant'>('rules');

  // Quick reference links to common sections
  const quickLinks = [
    { name: 'Combat', section: 'Space Combat & Ground Combat' },
    { name: 'Action Phase', section: 'Tactical Actions' },
    { name: 'Agenda Phase', section: 'Agenda Phase' },
    { name: 'Objectives', section: 'Objectives' },
    { name: 'Strategy Cards', section: 'Strategy Cards' },
    { name: 'Status Phase', section: 'Status Phase' },
    { name: 'Technology', section: 'Technology' },
    { name: 'Units', section: 'Units' },
  ];

  const documents = [
    { key: 'rules', label: 'Core Rules', path: '/ti-rules.pdf' },
    { key: 'clarifications', label: 'Rules Clarifications', path: '/rules-clarifications.pdf' },
    { key: 'discordant', label: 'Discordant Stars', path: '/discordant-stars.docx' },
  ];

  if (!isOpen) return null;

  return (
    <div
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        backgroundColor: 'rgba(0, 0, 0, 0.9)',
        zIndex: 10000,
        display: 'flex',
        flexDirection: 'column',
        padding: '20px',
      }}
    >
      {/* Header */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: '20px',
          padding: '15px',
          backgroundColor: '#0b1020',
          border: '1px solid #374151',
          borderRadius: '8px',
        }}
      >
        <h2 style={{ margin: 0, color: '#fbbf24', fontSize: '24px' }}>
          📖 Rules Reference
        </h2>
        <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
          <input
            type="text"
            placeholder="Search rules..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            style={{
              padding: '8px 12px',
              fontSize: '14px',
              backgroundColor: '#111827',
              color: '#e5e7eb',
              border: '1px solid #374151',
              borderRadius: '4px',
              width: '200px',
            }}
          />
          <button
            onClick={onClose}
            style={{
              padding: '8px 16px',
              fontSize: '16px',
              backgroundColor: '#dc2626',
              color: 'white',
              border: '1px solid #991b1b',
              borderRadius: '4px',
              cursor: 'pointer',
              fontWeight: 'bold',
            }}
          >
            ✕ Close
          </button>
        </div>
      </div>

      {/* Document Tabs */}
      <div
        style={{
          marginBottom: '15px',
          padding: '15px',
          backgroundColor: '#0b1020',
          border: '1px solid #374151',
          borderRadius: '8px',
        }}
      >
        <div style={{ display: 'flex', gap: '10px', marginBottom: '15px' }}>
          {documents.map((doc) => (
            <button
              key={doc.key}
              onClick={() => setActiveDocument(doc.key as any)}
              style={{
                padding: '10px 20px',
                fontSize: '14px',
                fontWeight: 'bold',
                backgroundColor: activeDocument === doc.key ? '#2563eb' : '#111827',
                color: activeDocument === doc.key ? 'white' : '#9ca3af',
                border: `2px solid ${activeDocument === doc.key ? '#1d4ed8' : '#374151'}`,
                borderRadius: '4px',
                cursor: 'pointer',
                transition: 'all 0.2s',
              }}
              onMouseEnter={(e) => {
                if (activeDocument !== doc.key) {
                  e.currentTarget.style.backgroundColor = '#1f2937';
                }
              }}
              onMouseLeave={(e) => {
                if (activeDocument !== doc.key) {
                  e.currentTarget.style.backgroundColor = '#111827';
                }
              }}
            >
              {doc.label}
            </button>
          ))}
        </div>

        {activeDocument === 'rules' && (
          <>
            <div style={{ color: '#9ca3af', fontSize: '14px', marginBottom: '10px' }}>
              Quick Reference:
            </div>
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
              {quickLinks.map((link) => (
                <button
                  key={link.name}
                  onClick={() => setSearchTerm(link.section)}
                  style={{
                    padding: '6px 12px',
                    fontSize: '13px',
                    backgroundColor: '#111827',
                    color: '#06b6d4',
                    border: '1px solid #374151',
                    borderRadius: '4px',
                    cursor: 'pointer',
                    transition: 'all 0.2s',
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.backgroundColor = '#1f2937';
                    e.currentTarget.style.borderColor = '#06b6d4';
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.backgroundColor = '#111827';
                    e.currentTarget.style.borderColor = '#374151';
                  }}
                >
                  {link.name}
                </button>
              ))}
            </div>
          </>
        )}
      </div>

      {/* Document Viewer */}
      <div
        style={{
          flex: 1,
          backgroundColor: '#111827',
          border: '1px solid #374151',
          borderRadius: '8px',
          overflow: 'hidden',
        }}
      >
        {activeDocument === 'discordant' ? (
          <div
            style={{
              width: '100%',
              height: '100%',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              padding: '40px',
              textAlign: 'center',
            }}
          >
            <div style={{ color: '#fbbf24', fontSize: '48px', marginBottom: '20px' }}>📄</div>
            <h3 style={{ color: '#e5e7eb', marginBottom: '10px' }}>Discordant Stars Reference</h3>
            <p style={{ color: '#9ca3af', marginBottom: '20px', maxWidth: '500px' }}>
              This document is in DOCX format and cannot be displayed in the browser.
            </p>
            <a
              href="/discordant-stars.docx"
              download
              style={{
                padding: '12px 24px',
                backgroundColor: '#2563eb',
                color: 'white',
                textDecoration: 'none',
                borderRadius: '4px',
                fontWeight: 'bold',
                border: '1px solid #1d4ed8',
              }}
            >
              📥 Download Document
            </a>
          </div>
        ) : (
          <iframe
            src={documents.find((d) => d.key === activeDocument)?.path || '/ti-rules.pdf'}
            style={{
              width: '100%',
              height: '100%',
              border: 'none',
            }}
            title={`Twilight Imperium - ${documents.find((d) => d.key === activeDocument)?.label}`}
          />
        )}
      </div>

      {/* Note about search */}
      {searchTerm && (
        <div
          style={{
            marginTop: '10px',
            padding: '10px',
            backgroundColor: '#0b1020',
            border: '1px solid #374151',
            borderRadius: '4px',
            color: '#9ca3af',
            fontSize: '13px',
            textAlign: 'center',
          }}
        >
          💡 Use Ctrl+F in the PDF viewer to search for "{searchTerm}"
        </div>
      )}
    </div>
  );
}
