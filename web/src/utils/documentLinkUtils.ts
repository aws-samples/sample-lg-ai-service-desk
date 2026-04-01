/**
 * AIの回答内の<id></id>タグをドキュメント詳細画面へのリンクに変換する
 */
export const convertDocumentIdsToLinks = (text: string): string => {
  const idTagRegex = /<id>(.*?)<\/id>/g;
  
  return text.replace(idTagRegex, (_, documentId) => {
    const url = `${window.location.origin}${window.location.pathname}?documentId=${encodeURIComponent(documentId)}`;
    return `<a href="${url}" class="text-blue-600 hover:text-blue-800 underline font-medium" onclick="handleDocumentLink('${documentId}'); return false;">帳票詳細を表示</a>`;
  });
};

/**
 * ドキュメントリンクがクリックされた時の処理
 */
export const handleDocumentLinkClick = (documentId: string) => {
  // URLにドキュメントIDを設定
  const url = new URL(window.location.href);
  url.searchParams.set('documentId', documentId);
  window.history.pushState({}, '', url.toString());
  
  // 管理画面に切り替えるイベントを発火
  window.dispatchEvent(new CustomEvent('showAdminPanel', { detail: { documentId } }));
};

// グローバル関数として登録（HTMLから呼び出すため）
declare global {
  interface Window {
    handleDocumentLink: (documentId: string) => void;
  }
}

window.handleDocumentLink = handleDocumentLinkClick;