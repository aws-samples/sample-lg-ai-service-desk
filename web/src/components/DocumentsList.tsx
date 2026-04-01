import React, { useEffect } from 'react';
import { useDocuments } from '../hooks/useDocuments';
import { Document } from './AdminPanel';

interface DocumentsListProps {
  onSelectDocument: (document: Document) => void;
}

export const DocumentsList: React.FC<DocumentsListProps> = ({ onSelectDocument }) => {
  const { documents, loading, fetchDocuments, addSampleDocuments } = useDocuments();

  useEffect(() => {
    fetchDocuments();
  }, [fetchDocuments]);

  if (loading) {
    return <div className="text-center py-8">読み込み中...</div>;
  }

  return (
    <div className="bg-white rounded-lg shadow max-h-[calc(100vh-12rem)] flex flex-col">
      <div className="px-6 py-4 border-b border-gray-200 flex justify-between items-center flex-shrink-0">
        <h2 className="text-xl font-semibold text-gray-900">帳票一覧</h2>
        <button
          onClick={addSampleDocuments}
          className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 text-sm"
        >
          サンプルデータ追加
        </button>
      </div>
      <div className="overflow-auto flex-1">
        <table className="min-w-full divide-y divide-gray-200">
          <thead className="bg-gray-50 sticky top-0">
            <tr>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                帳票名
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                種類
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                申請者名
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                作成日時
              </th>
            </tr>
          </thead>
          <tbody className="bg-white divide-y divide-gray-200">
            {documents.map((document) => (
              <tr 
                key={document.id}
                className="hover:bg-gray-50 cursor-pointer"
                onClick={() => {
                  // URLにドキュメントIDを追加してナビゲーション
                  const url = new URL(window.location.href);
                  url.searchParams.set('documentId', document.id);
                  window.history.pushState({}, '', url.toString());
                  onSelectDocument(document);
                }}
              >
                <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">
                  {document.name}
                </td>
                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                  {document.type}
                </td>
                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                  {document.personalInfo.name}
                </td>
                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                  {new Date(document.createdAt).toLocaleDateString('ja-JP')}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};