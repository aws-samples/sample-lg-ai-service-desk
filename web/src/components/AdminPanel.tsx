import React, { useEffect, useState } from 'react';
import { PiArrowLeft } from 'react-icons/pi';
import { useDocuments } from '../hooks/useDocuments';
import { DocumentDetail } from './DocumentDetail';
import { DocumentsList } from './DocumentsList';

export interface Document {
  id: string;
  name: string;
  type: string;
  personalInfo: {
    name: string;
    address: string;
    birthDate: string;
    phone: string;
  };
  certificates?: {
    type: string;
    content: string;
    purpose: string;
    price: number;
    quantity: number;
  }[];
  createdAt: string;
}

export interface AdminPanelProps {
  onBackToChat?: () => void;
  initialDocumentId?: string | null;
}

export const AdminPanel: React.FC<AdminPanelProps> = ({ onBackToChat, initialDocumentId }) => {
  const [selectedDocument, setSelectedDocument] = useState<Document | null>(null);
  const [documentId, setDocumentId] = useState<string | null>(null);
  const { documents, fetchDocuments } = useDocuments();

  // URLからドキュメントIDを取得とブラウザーナビゲーション対応
  useEffect(() => {
    const updateDocumentId = () => {
      const urlParams = new URLSearchParams(window.location.search);
      const docId = urlParams.get('documentId') || initialDocumentId || null;
      setDocumentId(docId);
      if (!docId) {
        setSelectedDocument(null);
      }
    };

    // 初期読み込み
    updateDocumentId();

    // ブラウザーの戻る/進むボタン対応
    window.addEventListener('popstate', updateDocumentId);
    
    return () => {
      window.removeEventListener('popstate', updateDocumentId);
    };
  }, [initialDocumentId]);

  // ドキュメントを取得
  useEffect(() => {
    fetchDocuments();
  }, [fetchDocuments]);

  // ドキュメントIDに基づいてドキュメントを選択
  useEffect(() => {
    if (documentId && documents.length > 0) {
      const doc = documents.find(d => d.id === documentId);
      if (doc) {
        setSelectedDocument(doc);
      }
    }
  }, [documentId, documents]);

  const handleSelectDocument = (document: Document) => {
    setSelectedDocument(document);
    // URLにドキュメントIDを追加
    const url = new URL(window.location.href);
    url.searchParams.set('documentId', document.id);
    window.history.pushState({}, '', url.toString());
  };

  const handleBackToList = () => {
    setSelectedDocument(null);
    // URLからドキュメントIDを削除
    const url = new URL(window.location.href);
    url.searchParams.delete('documentId');
    window.history.pushState({}, '', url.toString());
  };

  return (
    <div className="h-screen overflow-y-auto bg-gray-100 p-4">
      <div className="max-w-7xl mx-auto">
        {onBackToChat && (
          <button
            onClick={onBackToChat}
            className="absolute left-5 top-5 z-30 flex items-center gap-2 px-3 py-2 bg-primary text-white rounded-md  shadow-lg"
          >
            <PiArrowLeft className="text-lg" />
            チャット
          </button>
        )}
        <h1 className="text-3xl font-bold text-gray-900 mb-8">帳票管理システム</h1>
        
        {selectedDocument ? (
          <DocumentDetail 
            document={selectedDocument} 
            onBack={handleBackToList} 
          />
        ) : (
          <DocumentsList onSelectDocument={handleSelectDocument} />
        )}
      </div>
    </div>
  );
};