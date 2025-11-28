# 仕様変更リスト：ノード拡張方式の変更

## 概要
ノードの拡張方式を「関連語の自動生成」から「回答のセクション分け表示」に変更する。

---

## 1. データ構造の変更

### 1.1. `WordRelations` インターフェースの変更

**現在の構造:**
```typescript
interface WordRelations {
  word: string;
  meaning?: string;
  summary?: string;
  relatedWords: RelatedWord[]; // ← これを廃止
}
```

**新しい構造:**
```typescript
interface AnswerSections {
  question: string; // 質問内容
  answer: string; // 完全な回答
  sections: AnswerSection[]; // セクション分けされた回答
  summary?: string; // 質問の要約
}

interface AnswerSection {
  id: string; // セクションID
  title: string; // セクションタイトル
  content: string; // セクション内容
  order: number; // 表示順序
}
```

### 1.2. `GraphNode` の変更

**変更点:**
- `type` に `"section"` を追加（または `"chat"` を活用）
- `content` にセクション内容を保存
- `parentQuestion` フィールドを追加（どの質問から生成されたか）

```typescript
interface GraphNode {
  // ... 既存フィールド
  type: "memo" | "chat" | "section" | "word"; // "section" を追加
  parentQuestion?: string; // このセクションが属する質問
  sectionId?: string; // セクションID（AnswerSection.id）
}
```

### 1.3. `GraphLink` の変更

**変更点:**
- `relationType` の値に `"回答セクション"` と `"関連質問"` を追加
- `type` に `"chat-context"` を追加（デフォルト）

```typescript
interface GraphLink {
  from: string; // 送信元ノードID
  to: string; // 送信先ノードID
  type?: "manual" | "auto" | "chat-context"; // "chat-context" をデフォルトに
  relationType?: "回答セクション" | "関連質問" | string; // 接続の種類
  opacity?: number;
  createdAt?: number;
}
```

**`relationType` の値:**
- `"回答セクション"`: 中心ノード（質問）からセクションノード（回答の一部）への接続
- `"関連質問"`: セクションから質問して生成された新しいノードへの接続
- その他: 将来の拡張用（例: "参照", "補足" など）

---

## 2. API応答形式の変更

### 2.1. `queryWithMultiModal` の変更

**現在:**
```typescript
interface QueryResponse {
  answer: string;
  suggestedNodes: Array<{...}>; // ← 廃止
  keywords: string[];
  relatedConcepts: string[]; // ← 廃止
}
```

**新しい形式:**
```typescript
interface QueryResponse {
  answer: string; // 完全な回答
  sections: AnswerSection[]; // セクション分けされた回答
  questionSummary?: string; // 質問の要約（ノードタイトル用）
}
```

### 2.2. `getRelatedWords` の廃止または変更

**変更:**
- `getRelatedWords` 関数は廃止、または `getAnswerSections` に置き換え
- 質問ベースの回答取得に統一

---

## 3. ノード生成ロジックの変更

### 3.1. 初期質問時のノード生成（詳細仕様）

#### 3.1.1. ノード生成の流れ

**ステップ1: 質問の処理**
1. ユーザーが質問を入力（テキストのみ、または画像付き）
2. Gemini APIに質問を送信
3. AIが回答を生成

**ステップ2: 回答のセクション分け**
1. AIが回答を論理的なセクションに分割（3-7個程度）
2. 各セクションにタイトルと内容を付与
3. セクションの順序を決定

**ステップ3: ノードの生成**

**オプションA: 中心ノード + セクションノード方式（推奨）**
```
構造:
[中心ノード: 質問の要約 (depth: 0, type: "section" または "chat")]
    ↓
[セクション1 (depth: 1)]  [セクション2 (depth: 1)]  [セクション3 (depth: 1)]
```

**生成されるノード:**
- **中心ノード（1個）**:
  - `id`: 質問のハッシュまたは要約テキスト
  - `title`: 質問の要約（20文字以内、例: "好奇心について"）
  - `type`: `"section"` または `"chat"`
  - `content`: 完全な回答（全セクションの内容を結合）
  - `depth`: `0`
  - `parentQuestion`: 元の質問文
  - `fixed`: `true`（中心ノードとして固定）

- **セクションノード（3-7個）**:
  - `id`: `{質問ハッシュ}-section-{order}`
  - `title`: セクションタイトル（例: "好奇心の定義"）
  - `type`: `"section"`
  - `content`: セクション内容
  - `depth`: `1`
  - `parentQuestion`: 元の質問文
  - `sectionId`: セクションID
  - `order`: セクションの順序

**生成されるエッジ:**
- 中心ノード → 各セクションノード（`type: "chat-context"`, `relationType: "回答セクション"`）
- セクションノード同士は接続しない

**オプションB: セクションノードのみ方式（代替案）**
```
構造:
[セクション1 (depth: 0)]  [セクション2 (depth: 0)]  [セクション3 (depth: 0)]
```
- 中心ノードを作らず、セクションノードのみを表示
- すべて `depth: 0` として扱う
- セクションノード同士は接続しない（または弱い接続）

**推奨: オプションA**
- 質問の全体像を把握しやすい
- 階層構造が明確
- 後続の拡張が自然

#### 3.1.2. ノード配置の戦略

**中心ノードの配置:**
- 画面の中央に配置（`fixed: true`）
- 座標: `(0, 0)` または画面中央

**セクションノードの配置:**
- 中心ノードの周囲に円形に配置
- 角度: `(index * 2π) / sectionCount - π/2`（上から時計回り）
- 半径: `300-500px`（セクション数に応じて調整）
- 座標計算:
  ```typescript
  const angle = (index * 2 * Math.PI) / sectionCount - Math.PI / 2;
  const radius = 400;
  const x = Math.cos(angle) * radius;
  const y = Math.sin(angle) * radius;
  ```

#### 3.1.3. セクション分けの品質基準

**AIへの指示（プロンプト例）:**
```
ユーザーの質問に対する回答を、以下の基準でセクション分けしてください：

1. セクション数: 3-7個（回答の長さに応じて調整）
2. 各セクションは独立したトピックを扱う
3. セクションタイトルは簡潔に（20文字以内）
4. セクション内容は100-300文字程度
5. セクションの順序は論理的（時系列、重要度、関連性など）

各セクションには以下の情報を含めてください：
- id: 一意の識別子（例: "section-1"）
- title: セクションタイトル
- content: セクション内容
- order: 表示順序（1から開始）
```

**品質チェック:**
- セクション数が適切か（3-7個）
- セクションタイトルが明確か
- セクション内容が重複していないか
- セクションの順序が論理的か

#### 3.1.4. 最初の質問時のノード生成の推奨事項

**推奨アプローチ: 中心ノード + セクションノード方式**

**理由:**
1. **質問の全体像を把握しやすい**: 中心ノードに完全な回答が含まれるため、ユーザーは全体を把握できる
2. **階層構造が明確**: depth 0（質問）→ depth 1（回答のセクション）という構造が明確
3. **拡張が自然**: セクションから質問して拡張する際、新しい depth 2 のノードが生成され、階層が深くなる
4. **視覚的に分かりやすい**: 中心ノードを起点にセクションが放射状に配置される

**中心ノードの内容:**
- **タイトル**: 質問の要約（例: "好奇心について"）
  - 生成方法: `summarizeQuestion(question, 20)` を使用
  - または: 質問文そのまま（短い場合）
- **内容**: 完全な回答（全セクションの内容を結合）
  - 用途: ユーザーが全体を確認したい場合に参照
  - 表示: ノードカードで表示（長い場合は要約表示）

**セクションノードの役割:**
- 回答の各部分を独立したノードとして表示
- ユーザーは興味のあるセクションを選択して深掘りできる
- 各セクションは独立してキャプチャ可能

**代替アプローチ: セクションノードのみ方式**

**使用ケース:**
- 質問が非常に短い場合（例: "好奇心とは？"）
- 回答が短く、セクション分けが不自然な場合
- シンプルな表示を好む場合

**実装時の判断基準:**
```typescript
// セクション数が3個以下の場合、中心ノードを作らない
if (sections.length <= 3) {
  // セクションノードのみを生成（すべて depth: 0）
} else {
  // 中心ノード + セクションノードを生成
}
```

**推奨: 常に中心ノードを作成**
- 一貫性を保つため
- ユーザーの理解を助けるため
- 将来的な拡張性のため

### 3.2. ノード拡張時のロジック（詳細仕様）

#### 3.2.1. 拡張の流れ

**ステップ1: ユーザー操作**
1. ユーザーがセクションノードをタップ
2. ポップアップカードが表示される
3. 「探索/質問」ボタンを押下
4. 質問入力フィールドが表示される（**質問は必須**）

**ステップ2: 質問の処理**
1. ユーザーが質問を入力（例: "このセクションについてもっと詳しく教えて"）
2. 元のセクションの内容をコンテキストとして含める
3. Gemini APIに送信:
   ```
   コンテキスト: [元のセクションの内容]
   ユーザーの質問: [入力された質問]
   ```

**ステップ3: 回答の生成とセクション分け**
1. AIが回答を生成（元のセクションの内容を参照）
2. 回答をセクション分け（3.1.2節と同じ基準）

**ステップ4: ノードの生成**

**生成されるノード:**
- **新しい中心ノード（1個）**:
  - `id`: `{元のセクションID}-question-{質問ハッシュ}`
  - `title`: 質問の要約
  - `type`: `"section"`
  - `content`: 完全な回答
  - `depth`: `元のセクションのdepth + 1`
  - `parentQuestion`: 新しい質問文
  - `fixed`: `false`

- **新しいセクションノード（3-7個）**:
  - `id`: `{新しい中心ノードID}-section-{order}`
  - `title`: セクションタイトル
  - `type`: `"section"`
  - `content`: セクション内容
  - `depth`: `新しい中心ノードのdepth + 1`
  - `parentQuestion`: 新しい質問文
  - `sectionId`: セクションID
  - `order`: セクションの順序

**生成されるエッジ:**
- 元のセクション → 新しい中心ノード（`type: "chat-context"`, `relationType: "関連質問"`）
- 新しい中心ノード → 各新しいセクションノード（`type: "chat-context"`, `relationType: "回答セクション"`）

#### 3.2.2. ノード配置の戦略

**新しい中心ノードの配置:**
- 元のセクションから一定距離（例: 400px）離れた位置
- 角度: 元のセクションの角度から少しずらす（例: +30度）
- 座標計算:
  ```typescript
  const sourceNode = graphData.nodes.find(n => n.id === sourceNodeId);
  const angle = Math.atan2(sourceNode.y, sourceNode.x) + Math.PI / 6; // 30度ずらす
  const radius = 400;
  const x = sourceNode.x + Math.cos(angle) * radius;
  const y = sourceNode.y + Math.sin(angle) * radius;
  ```

**新しいセクションノードの配置:**
- 新しい中心ノードの周囲に円形に配置（3.1.2節と同じ）

#### 3.2.3. コンテキストの管理

**元のセクションの内容をコンテキストとして含める:**
- プロンプトに元のセクションの内容を追加
- 必要に応じて、親ノード（中心ノード）の内容も含める
- 会話の履歴を保持（将来的な拡張）

**例:**
```
コンテキスト:
[元のセクションのタイトル]: [元のセクションの内容]

ユーザーの質問: [入力された質問]

上記のコンテキストを参照して、ユーザーの質問に回答してください。
回答は3-7個のセクションに分けてください。
```

---

## 4. キャッシュ戦略の変更

### 4.1. キャッシュ構造の変更

**現在:**
- パス: `wordCache/{word}`
- 構造: `WordRelations`（単語ベース）

**新しい方式:**
- パス: `answerCache/{questionHash}` または `answerCache/{questionId}`
- 構造: `AnswerSections`（質問+回答ベース）
- 質問のハッシュまたはIDをキーにする

### 4.2. キャッシュ関数の変更

**変更が必要な関数:**
- `getCachedWordRelations` → `getCachedAnswerSections`
- `cacheWordRelations` → `cacheAnswerSections`

---

## 5. UI/UXの変更

### 5.1. ノード表示

**変更点:**
- セクションノードの表示方法
- ノードタイトル = セクションタイトル
- ノード内容 = セクション内容

### 5.2. 探索ボタンの動作

**変更点:**
- 「探索/質問」ボタンは必須（質問なしの拡張は廃止）
- 質問入力フィールドを必須化
- プレースホルダー: "このセクションについて質問してください"

### 5.3. ノードカードの表示

**セクションノードの場合:**
- タイトル: セクションタイトル
- 内容: セクション内容
- 「探索/質問」ボタン: このセクションについて質問
- 「キャプチャ」ボタン: そのまま

---

## 6. PROJECT_MEMO.md の更新箇所

### 6.1. 機能1：質問・探索機能

**変更箇所:**
- 要件1: 「関連ノードを生成」→「回答をセクション分けしてノードを生成」
- 要件2: 「関連トピックを拡張」→「そのセクションについて質問して拡張」
- ノードタイプ: `"section"` を追加、`"word"` は非推奨に

### 6.2. ノードタイプの説明

**変更:**
- `word`: 単語・概念ノード（**非推奨、後方互換性のため残す**）
- `section`: 回答のセクション（**新規追加**）
- `memo`: メモノード（変更なし）
- `chat`: チャットノード（変更なし、または `section` に統合）

### 6.3. 探索フロー（6.3節）

**変更:**
- ステップ2: 「質問なしで拡張も可能」→「質問は必須」
- ステップ3: キャッシュ確認のロジック変更
- ステップ4: 「関連ノードを取得」→「回答をセクション分けして取得」
- ステップ6: 「関連ノード群」→「セクションノード群」

### 6.4. Firebaseデータ設計（7.1節）

**変更:**
- `words_cache` → `answer_cache` に変更
- ドキュメント構造を `AnswerSections` に変更
- `related_words` フィールドを削除

### 6.5. 総合フロー（8.2, 8.3節）

**変更:**
- 8.2節: 「関連ノード」→「セクションノード」
- 8.3節: 全体的なフローを質問ベースに変更
- ステップ4: `related_words` 配列の取得を削除
- ステップ5: 「関連ノードを取得」→「回答をセクション分けして取得」

---

## 7. 実装ファイルの変更箇所

### 7.1. 型定義
- `types/graph.ts`: `GraphNode`, `GraphLink` の変更
- `lib/gemini.ts`: `WordRelations` → `AnswerSections` に変更、`QueryResponse` の変更

### 7.2. API関数
- `lib/gemini.ts`:
  - `getRelatedWords` → 廃止または `getAnswerSections` に置き換え
  - `queryWithMultiModal`: 応答形式を変更
  - プロンプトを変更（セクション分けを指示）

### 7.3. キャッシュ関数
- `lib/cache.ts`:
  - `getCachedWordRelations` → `getCachedAnswerSections`
  - `cacheWordRelations` → `cacheAnswerSections`
  - コレクション名を `wordCache` → `answerCache` に変更

### 7.4. フック
- `hooks/useGraphData.ts`:
  - `addRelations` 関数を `addAnswerSections` に変更
  - ノード生成ロジックを変更（`relatedWords` → `sections`）
- `hooks/useHomeLogic.ts`:
  - `loadWordRelations` → `loadAnswerSections` に変更
  - `loadWordRelationsForExpand` → `expandFromSection` に変更

### 7.5. コンポーネント
- `components/neuron-map/NodeInfoOverlay.tsx`:
  - セクションノードの表示ロジックを追加
  - 探索ボタンの動作を変更
- `components/neuron-map/NeuronMapContainer.tsx`:
  - ノード拡張のハンドラーを変更

---

## 8. 後方互換性の考慮

### 8.1. 既存データの扱い

- 既存の `word` タイプノードは表示可能にする
- 既存の `WordRelations` キャッシュは読み込み可能にする（移行期間中）
- 既存のマップデータは読み込み可能にする

### 8.2. 移行戦略

- 段階的な移行を検討
- 既存データの自動変換機能を追加（オプション）

---

## 9. その他の考慮事項

### 9.1. セクション分けのロジック

- AIにセクション分けを指示するプロンプトを設計
- セクション数の目安: 3-7個程度
- セクションタイトルは簡潔に（20文字以内推奨）

### 9.2. ノード間の接続（詳細仕様）

#### 9.2.1. 接続の種類とルール

**接続タイプ（`GraphLink.type`）:**
- `"chat-context"`: チャットの文脈に基づく接続（質問→回答、セクション→拡張質問）
- `"manual"`: ユーザーが手動で作成した接続（将来の機能）
- `"auto"`: 自動生成された接続（非推奨、後方互換性のため残す）

**接続関係（`GraphLink.relationType`）:**
- `"回答セクション"`: 中心ノード（質問）からセクションノード（回答の一部）への接続
- `"関連質問"`: セクションから質問して生成された新しいセクションへの接続
- `"同じ質問"`: 同じ質問から生成されたセクション同士（**接続しない**）

#### 9.2.2. 接続ルール

**ルール1: 最初の質問時の接続**
```
[中心ノード: 質問の要約 (depth: 0)]
    ↓ (回答セクション)
[セクション1 (depth: 1)]  [セクション2 (depth: 1)]  [セクション3 (depth: 1)]
```
- 中心ノードから各セクションノードへ接続（`type: "chat-context"`, `relationType: "回答セクション"`）
- セクションノード同士は**接続しない**（同じ質問から生成されたが、直接的な関係はない）

**ルール2: セクションからの拡張時の接続**
```
[セクションA (depth: 1)]
    ↓ (関連質問)
[新しい中心ノード: 質問の要約 (depth: 2)]
    ↓ (回答セクション)
[セクションA-1 (depth: 2)]  [セクションA-2 (depth: 2)]
```
- 元のセクションから新しい中心ノードへ接続（`type: "chat-context"`, `relationType: "関連質問"`）
- 新しい中心ノードから新しいセクションノードへ接続（`type: "chat-context"`, `relationType: "回答セクション"`）

**ルール3: 同じセクションからの複数回の質問**
- 同じセクションから複数回質問した場合、それぞれ独立した中心ノードとセクションノードが生成される
- すべて元のセクションから接続される（分岐構造）

#### 9.2.3. 接続の視覚的表現

- **エッジの色**: depthに応じて色分け（階層色分け仕様に準拠）
- **エッジの太さ**: すべて同じ（1px）
- **エッジのラベル**: `relationType` を表示（オプション、デフォルトは非表示）
- **エッジの方向**: 有向エッジ（矢印付き）

#### 9.2.4. 接続の制約

- **同じdepthのノード同士は接続しない**（セクションノード同士など）
- **循環接続は許可しない**（A→B→A のような構造は作らない）
- **自己接続は許可しない**（ノードから自分自身への接続は作らない）

#### 9.2.5. 接続の視覚的例

**例1: 最初の質問とその拡張**
```
                    [Q1: 好奇心について (depth: 0)]
                           ↓ (回答セクション)
        [S1: 定義]    [S2: 種類]    [S3: 重要性]    [S4: 育て方]
        (depth: 1)   (depth: 1)   (depth: 1)   (depth: 1)
              ↓ (関連質問)
        [Q2: 種類について (depth: 2)]
              ↓ (回答セクション)
    [S2-1: 知的好奇心]  [S2-2: 社会的好奇心]  [S2-3: 感覚的好奇心]
        (depth: 2)        (depth: 2)        (depth: 2)
```

**例2: 複数のセクションからの拡張**
```
                    [Q1: 好奇心について (depth: 0)]
                           ↓
        [S1: 定義]    [S2: 種類]    [S3: 重要性]
        (depth: 1)   (depth: 1)   (depth: 1)
              ↓            ↓            ↓
        [Q2: ...]    [Q3: ...]    [Q4: ...]
        (depth: 2)   (depth: 2)   (depth: 2)
```

**説明:**
- `Q`: 質問の要約（中心ノード）
- `S`: セクションノード
- `↓`: エッジ（接続）
- 括弧内: depth とタイトル

#### 9.2.6. 実装時の注意点

**エッジの生成ロジック:**
```typescript
// 同じ質問から生成されたセクション同士は接続しない
if (node1.parentQuestion === node2.parentQuestion && 
    node1.depth === node2.depth && 
    node1.type === "section" && node2.type === "section") {
  // 接続を作成しない
  return;
}

// 中心ノードからセクションノードへの接続
if (fromNode.depth === 0 && toNode.depth === 1 && 
    fromNode.parentQuestion === toNode.parentQuestion) {
  // 接続を作成（type: "chat-context", relationType: "回答セクション"）
  createEdge(fromNode.id, toNode.id, "chat-context", "回答セクション");
}

// セクションから新しい質問への接続
if (fromNode.depth === N && toNode.depth === N + 1 && 
    toNode.parentQuestion !== fromNode.parentQuestion) {
  // 接続を作成（type: "chat-context", relationType: "関連質問"）
  createEdge(fromNode.id, toNode.id, "chat-context", "関連質問");
}
```

**エッジの検証:**
- エッジ作成前に、既存のエッジをチェック（重複防止）
- 循環参照をチェック（A→B→A のような構造を防ぐ）
- 自己接続をチェック（ノードから自分自身への接続を防ぐ）

### 9.3. パフォーマンス

- セクション数が多くなりすぎないように制限
- キャッシュの効率化（質問のハッシュ化など）

---

## 10. 削除・廃止する機能

- ✅ 関連語の自動生成機能（`relatedWords` の自動生成）
- ✅ 質問なしでのノード拡張
- ✅ `word` タイプノードの新規作成（既存は表示可能）
- ✅ `getRelatedWords` 関数（または非推奨化）

