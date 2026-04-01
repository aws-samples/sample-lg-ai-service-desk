import React from 'react';
import { PiArrowRight, PiCertificate, PiGitBranch, PiUsers, PiX } from 'react-icons/pi';
import backgroundImage from '../assets/01-background.png';
import architectureImage from '../assets/02-architecture.png';

interface ArchitectureModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const ArchitectureModal: React.FC<ArchitectureModalProps> = ({ isOpen, onClose }) => {
  if (!isOpen) return null;

  return (
    <>
      <div className="fixed inset-0 z-50 flex items-center justify-center">
        {/* Backdrop */}
        <div className="absolute inset-0 bg-black bg-opacity-50" onClick={onClose} />

        {/* Modal */}
        <div className="relative bg-white rounded-lg shadow-xl w-[90vw] max-w-5xl max-h-[85vh] flex flex-col">
          {/* ヘッダー */}
          <div className="bg-white border-b border-gray-200 px-6 py-4 flex items-center justify-between rounded-t-lg">
            <h1 className="text-2xl font-bold text-gray-800">総合窓口 AI エージェントのアーキテクチャ</h1>
            <button onClick={onClose} className="text-gray-400 hover:text-gray-600">
              <PiX className="text-2xl" />
            </button>
          </div>

          {/* メインコンテンツ */}
          <div className="flex-1 overflow-y-auto p-6">
            {/* 背景画像 */}
            <section className="mb-8">
              <div className="rounded-lg overflow-hidden border border-gray-200">
                <img 
                  src={backgroundImage} 
                  alt="背景画像" 
                  className="w-full h-auto"
                />
              </div>
            </section>

            {/* 概要 */}
            <section className="mb-8">
              <h2 className="text-xl font-semibold text-gray-800 mb-3 flex items-center gap-2">
                <PiGitBranch className="text-blue-600" />
                複数のエージェントが協業してタスクをこなす Swarm
              </h2>
              <p className="text-gray-700 leading-relaxed">
                Swarmは、複数のAIエージェントが協調して動作するマルチエージェントパターンです。
                各エージェントは専門分野を持ち、必要に応じて他のエージェントに処理を引き継ぎ（ハンドオフ）ながら、
                複雑なタスクを効率的に処理します。
              </p>
            </section>

            {/* エージェント構成 */}
            <section className="mb-8">
              <h2 className="text-xl font-semibold text-gray-800 mb-4 flex items-center gap-2">
                <PiUsers className="text-green-600" />
                3つの専門エージェント
              </h2>
              
              <div className="space-y-4">
                {/* Reception Agent */}
                <div className="border-2 border-green-200 rounded-lg p-4 bg-green-50">
                  <div className="flex items-center gap-3 mb-2">
                    <div className="w-10 h-10 rounded-full bg-green-500 flex items-center justify-center text-white font-bold">
                      R
                    </div>
                    <h3 className="text-lg font-semibold text-gray-800">総合受付</h3>
                  </div>
                  <p className="text-gray-700 mb-2">
                    住民の用件を最初に聞き取り、適切な担当エージェントに案内する役割を担います。
                  </p>
                  <div className="text-sm text-gray-600">
                    <strong>主な機能:</strong> 用件のヒアリング、エージェント振り分け、会話の開始・終了
                  </div>
                </div>

                {/* Certificate Agent */}
                <div className="border-2 border-blue-200 rounded-lg p-4 bg-blue-50">
                  <div className="flex items-center gap-3 mb-2">
                    <div className="w-10 h-10 rounded-full bg-blue-500 flex items-center justify-center text-white font-bold">
                      C
                    </div>
                    <h3 className="text-lg font-semibold text-gray-800">証明書発行</h3>
                  </div>
                  <p className="text-gray-700 mb-2">
                    住民票、戸籍謄本、印鑑証明書などの証明書発行業務を専門に担当します。
                  </p>
                  <div className="text-sm text-gray-600">
                    <strong>主な機能:</strong> 申請情報の収集、証明書データの生成・保存
                  </div>
                </div>

                {/* Inquiry Agent */}
                <div className="border-2 border-purple-200 rounded-lg p-4 bg-purple-50">
                  <div className="flex items-center gap-3 mb-2">
                    <div className="w-10 h-10 rounded-full bg-purple-500 flex items-center justify-center text-white font-bold">
                      I
                    </div>
                    <h3 className="text-lg font-semibold text-gray-800">問い合わせ回答</h3>
                  </div>
                  <p className="text-gray-700 mb-2">
                    窓口営業時間、必要書類、手続き方法などの一般的な質問に回答します。
                  </p>
                  <div className="text-sm text-gray-600">
                    <strong>主な機能:</strong> Knowledge Base検索、手続き情報の提供
                  </div>
                </div>
              </div>
            </section>

            {/* ハンドオフフロー */}
            <section className="mb-8">
              <h2 className="text-xl font-semibold text-gray-800 mb-4 flex items-center gap-2">
                <PiArrowRight className="text-orange-600" />
                ハンドオフの流れ
              </h2>
              
              <div className="bg-gray-50 rounded-lg p-6">
                <div className="flex items-center justify-center gap-4 flex-wrap">
                  <div className="flex flex-col items-center">
                    <div className="w-16 h-16 rounded-full bg-green-500 flex items-center justify-center text-white font-bold text-xl mb-2">
                      R
                    </div>
                    <span className="text-sm font-medium text-gray-700">総合受付</span>
                    <span className="text-xs text-gray-500">エントリーポイント</span>
                  </div>

                  <PiArrowRight className="text-3xl text-gray-400" />

                  <div className="flex flex-col items-center">
                    <div className="w-16 h-16 rounded-full bg-blue-500 flex items-center justify-center text-white font-bold text-xl mb-2">
                      C
                    </div>
                    <span className="text-sm font-medium text-gray-700">証明書発行</span>
                    <span className="text-xs text-gray-500">証明書発行時</span>
                  </div>

                  <div className="flex flex-col items-center mx-4">
                    <span className="text-sm text-gray-500 mb-2">または</span>
                  </div>

                  <div className="flex flex-col items-center">
                    <div className="w-16 h-16 rounded-full bg-purple-500 flex items-center justify-center text-white font-bold text-xl mb-2">
                      I
                    </div>
                    <span className="text-sm font-medium text-gray-700">問い合わせ回答</span>
                    <span className="text-xs text-gray-500">問い合わせ時</span>
                  </div>

                  <PiArrowRight className="text-3xl text-gray-400" />

                  <div className="flex flex-col items-center">
                    <div className="w-16 h-16 rounded-full bg-green-500 flex items-center justify-center text-white font-bold text-xl mb-2">
                      R
                    </div>
                    <span className="text-sm font-medium text-gray-700">総合受付</span>
                    <span className="text-xs text-gray-500">完了・次の用件</span>
                  </div>
                </div>

                <div className="mt-6 space-y-2 text-sm text-gray-700">
                  <p><strong>1. 初回接触:</strong> 必ず総合受付エージェントから開始</p>
                  <p><strong>2. 専門対応:</strong> 用件に応じて証明書発行または問い合わせ回答にハンドオフ</p>
                  <p><strong>3. 継続会話:</strong> 前回のエージェントから再開（話題転換時は総合受付に戻る）</p>
                  <p><strong>4. 完了処理:</strong> タスク完了後、総合受付が次の用件を確認</p>
                </div>
              </div>
            </section>

            {/* 技術的特徴 */}
            <section className="mb-8">
              <h2 className="text-xl font-semibold text-gray-800 mb-4 flex items-center gap-2">
                <PiCertificate className="text-indigo-600" />
                技術的特徴
              </h2>
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="border border-gray-200 rounded-lg p-4">
                  <h3 className="font-semibold text-gray-800 mb-2">マルチモデル・マルチリージョン</h3>
                  <p className="text-sm text-gray-700">
                    各エージェントは異なるBedrockモデルとAWSリージョンを使用し、
                    負荷分散とレジリエンスを実現しています。
                  </p>
                </div>

                <div className="border border-gray-200 rounded-lg p-4">
                  <h3 className="font-semibold text-gray-800 mb-2">自動ルーティング</h3>
                  <p className="text-sm text-gray-700">
                    会話履歴と最新メッセージから適切な開始エージェントを自動判定し、
                    スムーズな会話継続を実現します。
                  </p>
                </div>

                <div className="border border-gray-200 rounded-lg p-4">
                  <h3 className="font-semibold text-gray-800 mb-2">無限ループ防止</h3>
                  <p className="text-sm text-gray-700">
                    最大ハンドオフ回数（20回）と繰り返し検出機能により、
                    エージェント間の無限ループを防止します。
                  </p>
                </div>

                <div className="border border-gray-200 rounded-lg p-4">
                  <h3 className="font-semibold text-gray-800 mb-2">専門ツール統合</h3>
                  <p className="text-sm text-gray-700">
                    各エージェントは専門ツール（Knowledge Base検索、DynamoDB保存など）を持ち、
                    効率的にタスクを実行します。
                  </p>
                </div>
              </div>
            </section>

            {/* アーキテクチャ図 */}
            <section>
              <div className="rounded-lg overflow-hidden border border-gray-200">
                <img 
                  src={architectureImage} 
                  alt="アーキテクチャ図" 
                  className="w-full h-auto"
                />
              </div>
            </section>
          </div>
        </div>
      </div>
    </>
  );
};
