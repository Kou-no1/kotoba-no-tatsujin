# フェーズ01 — 0.1.0
実装: ホーム・レスポンシブUI・図鑑の試作（構造確認用12語）・検索/カテゴリ/難易度・個別詳細・漢検まなび帖リンク・ファビコン/オリジナル絵札SVG・PWA基盤。
未実装: 正式教材70語と個別挿絵、クイズ、検定、プリント工房、IndexedDB/バックアップ、絵本、水彩カード、note商品、正式公開、漢検側の逆リンク。サンプルは全件 draft として正式出題しない。語彙難易度も仮分類。
開発起動: npm install → npm run dev
確認: npm test → npm run build → npm run preview
公開: GitHub Pages で dist を配置する。Pages 有効化・公開先確定後に、漢検側のリンクを追加し、実機/PWA動作を検証する。
PWA: SVG アイコンのみのため、OSによってインストール表示が異なる。192/512px PNG、iOS touch icon、更新検証は公開前に整える。
