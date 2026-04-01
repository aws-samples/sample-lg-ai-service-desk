import React from 'react';
import { Document } from './AdminPanel';

interface DocumentDetailProps {
  document: Document;
  onBack: () => void;
}

export const DocumentDetail: React.FC<DocumentDetailProps> = ({ document, onBack }) => {
  return (
    <div className="bg-white rounded-lg shadow max-h-[calc(100vh-12rem)] flex flex-col">
      <div className="px-6 py-4 border-b border-gray-200 flex items-center justify-between flex-shrink-0">
        <h2 className="text-xl font-semibold text-gray-900">帳票詳細</h2>
        <button
          onClick={onBack}
          className="px-4 py-2 text-sm font-medium text-gray-700 bg-gray-100 rounded-md hover:bg-gray-200"
        >
          戻る
        </button>
      </div>
      
      <div className="overflow-y-auto flex-1">
        <div className="max-w-4xl mx-auto p-8 bg-white">
        {/* Document Header */}
        <div className="text-right text-sm mb-4">{document.id}</div>
        
        <div className="text-center mb-8">
          <h1 className="text-2xl font-bold mb-4">あおば市　証明交付申請書</h1>
          <div className="inline-block border-2 border-black px-4 py-2">
            <div className="text-xs">呼出番号</div>
            <div className="w-20 h-8 border border-gray-400 mt-1"></div>
          </div>
        </div>

        <div className="text-right mb-4">令和7年8月22日</div>
        
        <div className="mb-2">あおば市長　様</div>
        <div className="text-right mb-6">証明対象者との関係　本人</div>

        {/* Applicant Information */}
        <div className="mb-8">
          <div className="flex items-center mb-4">
            <span className="text-lg font-bold mr-2">◆</span>
            <span className="font-bold">窓口に来られた方</span>
          </div>
          
          <table className="w-full border-collapse border-2 border-black">
            <tbody>
              <tr>
                <td className="bg-yellow-200 border border-black p-2 w-20 font-medium">氏　名</td>
                <td className="border border-black p-2">
                  {document.personalInfo.name}
                  <div className="text-xs text-gray-600 mt-1">申請内容に間違いなければ、氏名をお書きください。</div>
                </td>
                <td className="bg-yellow-200 border border-black p-2 w-20 font-medium">生年月日</td>
                <td className="border border-black p-2 w-32">{document.personalInfo.birthDate}</td>
              </tr>
              <tr>
                <td className="bg-yellow-200 border border-black p-2 font-medium">（署名欄）</td>
                <td className="border border-black p-2"></td>
                <td className="bg-yellow-200 border border-black p-2 font-medium">連絡先<br/>電話番号</td>
                <td className="border border-black p-2">
                  {document.personalInfo.phone}
                  <div className="text-xs text-gray-600 mt-1">連絡のつく番号をお書きください</div>
                </td>
              </tr>
              <tr>
                <td className="bg-yellow-200 border border-black p-2 font-medium">住　所</td>
                <td className="border border-black p-2" colSpan={3}>{document.personalInfo.address}</td>
              </tr>
            </tbody>
          </table>
          <div className="text-xs text-right mt-1">※偽りその他不正の手段により交付を受けたときは三十万円以下の罰金に処せられます。</div>
        </div>

        {/* Certificate Subject */}
        <div className="mb-8">
          <div className="flex items-center mb-4">
            <span className="text-lg font-bold mr-2">◆</span>
            <span className="font-bold">どなたの証明が必要ですか（証明対象者）</span>
          </div>
          
          <table className="w-full border-collapse border-2 border-black">
            <tbody>
              <tr>
                <td className="bg-yellow-200 border border-black p-2 w-20 font-medium">氏　名</td>
                <td className="border border-black p-2">
                  {document.personalInfo.name}
                </td>
                <td className="bg-yellow-200 border border-black p-2 w-20 font-medium">生年月日</td>
                <td className="border border-black p-2 w-32">{document.personalInfo.birthDate}</td>
              </tr>
              <tr>
                <td className="bg-yellow-200 border border-black p-2 font-medium">住　所</td>
                <td className="border border-black p-2" colSpan={3}>{document.personalInfo.address}</td>
              </tr>
              <tr>
                <td className="bg-yellow-200 border border-black p-2 font-medium">必要な戸籍<br/>の表示</td>
                <td className="border border-black p-2">本籍</td>
                <td className="border border-black p-2 text-center">筆頭者</td>
                <td className="border border-black p-2"></td>
              </tr>
            </tbody>
          </table>
        </div>

        {/* Certificate Details */}
        <div className="mb-8">
          <div className="flex items-center mb-4">
            <span className="text-lg font-bold mr-2">◆</span>
            <span className="font-bold">申請する証明書</span>
            <span className="ml-auto text-sm">※住民票に個人番号・住民票コードの記載が必要な方はお申し出ください。</span>
          </div>
          
          <table className="w-full border-collapse border-2 border-black">
            <thead>
              <tr className="bg-yellow-200">
                <th className="border border-black p-2 w-8"></th>
                <th className="border border-black p-2 w-32">種類</th>
                <th className="border border-black p-2">内容</th>
                <th className="border border-black p-2 w-32">使用目的</th>
                <th className="border border-black p-2 w-16">単価</th>
                <th className="border border-black p-2 w-16">件数</th>
                <th className="border border-black p-2 w-20">小計</th>
              </tr>
            </thead>
            <tbody>
              {document.certificates?.map((cert, index) => (
                <tr key={index}>
                  <td className="border border-black p-2 text-center">{index + 1}</td>
                  <td className="border border-black p-2">{cert.type}</td>
                  <td className="border border-black p-2">{cert.content}</td>
                  <td className="border border-black p-2">{cert.purpose}</td>
                  <td className="border border-black p-2 text-center">{cert.price}</td>
                  <td className="border border-black p-2 text-center">{cert.quantity}</td>
                  <td className="border border-black p-2 text-center">{cert.price * cert.quantity}</td>
                </tr>
              )) || (
                <tr>
                  <td className="border border-black p-2 text-center">1</td>
                  <td className="border border-black p-2">{document.type}</td>
                  <td className="border border-black p-2">-</td>
                  <td className="border border-black p-2">-</td>
                  <td className="border border-black p-2 text-center">250</td>
                  <td className="border border-black p-2 text-center">1</td>
                  <td className="border border-black p-2 text-center">250</td>
                </tr>
              )}
            </tbody>
          </table>
          
          <div className="flex justify-end mt-2">
            <div className="border-2 border-black">
              <div className="bg-yellow-200 border-b border-black px-4 py-2 font-medium">手数料合計</div>
              <div className="px-4 py-2 text-right font-bold text-lg">
                {document.certificates?.reduce((total, cert) => total + (cert.price * cert.quantity), 0) || 250} 円
              </div>
            </div>
          </div>
        </div>
        </div>
      </div>
    </div>
  );
};