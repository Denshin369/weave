# 実装ガイド：ノード拡張方式の変更

## 📌 変更の概要

ノードの拡張方式を「関連語の自動生成」から「回答のセクション分け表示」に変更します。

**目的**: Geminiのチャットが長くなると過去の内容を参照しにくい問題を解決し、ノードベースで会話の流れを可視化する。

---

## 🎯 変更の全体像

### Before（現在）
```
質問 → 回答 + 関連語（自動生成）
     ↓
[中心ノード: 回答]
     ↓
[関連語1] [関連語2] [関連語3] ...（自動生成）
```

### After（新仕様）
```
質問 → 回答をセクション分け
     ↓
[中心ノード: 質問の要約]
     ↓
[セクション1] [セクション2] [セクション3] ...（回答の各部分）
```

---

## 📋 実装チェックリスト

### Phase 1: データ構造の変更

- [ ] `types/graph.ts` を更新
  - [ ] `GraphNode` に `parentQuestion?: string` を追加
  - [ ] `GraphNode` に `sectionId?: string` を追加
  - [ ] `GraphNode.type` に `"section"` を追加
  - [ ] `GraphLink.relationType` の値に `"回答セクション"` と `"関連質問"` を追加

- [ ] `lib/gemini.ts` を更新
  - [ ] `WordRelations` → `AnswerSections` インターフェースを作成
  - [ ] `AnswerSection` インターフェースを作成
  - [ ] `QueryResponse` を更新（`sections: AnswerSection[]` を追加）
  - [ ] `queryWithMultiModal` のプロンプトを変更（セクション分けを指示）
  - [ ] `getRelatedWords` を廃止または非推奨化

### Phase 2: キャッシュ戦略の変更

- [ ] `lib/cache.ts` を更新
  - [ ] `getCachedWordRelations` → `getCachedAnswerSections` に変更
  - [ ] `cacheWordRelations` → `cacheAnswerSections` に変更
  - [ ] コレクション名を `wordCache` → `answerCache` に変更
  - [ ] キャッシュキーを質問のハッシュに変更

### Phase 3: ノード生成ロジックの変更

- [ ] `hooks/useGraphData.ts` を更新
  - [ ] `addRelations` → `addAnswerSections` に変更
  - [ ] ノード生成ロジックを変更（`relatedWords` → `sections`）
  - [ ] エッジ生成ロジックを変更（接続ルールに従う）

- [ ] `hooks/useHomeLogic.ts` を更新
  - [ ] `loadWordRelations` → `loadAnswerSections` に変更
  - [ ] `loadWordRelationsForExpand` → `expandFromSection` に変更
  - [ ] `handleQueryWithImages` を更新（セクション分けに対応）

### Phase 4: UI/UXの変更

- [ ] `components/neuron-map/NodeInfoOverlay.tsx` を更新
  - [ ] セクションノードの表示ロジックを追加
  - [ ] 「探索/質問」ボタンの動作を変更（質問を必須に）
  - [ ] プレースホルダーを更新

- [ ] `components/neuron-map/NeuronMapContainer.tsx` を更新
  - [ ] ノード拡張のハンドラーを変更

### Phase 5: テストと検証

- [ ] 最初の質問時のノード生成をテスト
- [ ] セクションからの拡張をテスト
- [ ] ノード間の接続が正しく生成されることを確認
- [ ] キャッシュが正しく動作することを確認
- [ ] 既存データとの互換性を確認

---

## 🔧 実装の詳細

### 1. データ構造

#### AnswerSections インターフェース
```typescript
interface AnswerSections {
  question: string;        // 質問内容
  answer: string;          // 完全な回答
  sections: AnswerSection[]; // セクション分けされた回答
  summary?: string;        // 質問の要約
}

interface AnswerSection {
  id: string;      // セクションID（例: "section-1"）
  title: string;   // セクションタイトル（20文字以内）
  content: string; // セクション内容（100-300文字程度）
  order: number;   // 表示順序（1から開始）
}
```

#### GraphNode の拡張
```typescript
interface GraphNode {
  // ... 既存フィールド
  type: "memo" | "chat" | "section" | "word";
  parentQuestion?: string; // このセクションが属する質問
  sectionId?: string;      // セクションID
}
```

#### GraphLink の拡張
```typescript
interface GraphLink {
  // ... 既存フィールド
  type?: "manual" | "auto" | "chat-context";
  relationType?: "回答セクション" | "関連質問" | string;
}
```

### 2. APIプロンプトの変更

#### queryWithMultiModal のプロンプト例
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

返答は以下のJSON形式で返してください：
{
  "answer": "完全な回答",
  "sections": [
    {
      "id": "section-1",
      "title": "セクションタイトル",
      "content": "セクション内容",
      "order": 1
    }
  ],
  "questionSummary": "質問の要約"
}
```

### 3. ノード生成ロジック

#### 最初の質問時のノード生成
```typescript
// 1. 中心ノードを生成
const centerNode: GraphNode = {
  id: questionHash,
  title: questionSummary, // 質問の要約（20文字以内）
  type: "section",
  content: fullAnswer,    // 完全な回答
  depth: 0,
  parentQuestion: question,
  fixed: true,
  // ... その他のフィールド
};

// 2. セクションノードを生成
const sectionNodes: GraphNode[] = sections.map((section, index) => {
  const angle = (index * 2 * Math.PI) / sections.length - Math.PI / 2;
  const radius = 400;
  
  return {
    id: `${questionHash}-section-${section.order}`,
    title: section.title,
    type: "section",
    content: section.content,
    depth: 1,
    parentQuestion: question,
    sectionId: section.id,
    order: section.order,
    x: Math.cos(angle) * radius,
    y: Math.sin(angle) * radius,
    // ... その他のフィールド
  };
});

// 3. エッジを生成
const edges: GraphLink[] = sectionNodes.map(sectionNode => ({
  from: centerNode.id,
  to: sectionNode.id,
  type: "chat-context",
  relationType: "回答セクション",
}));
```

#### セクションからの拡張
```typescript
// 1. 新しい中心ノードを生成
const newCenterNode: GraphNode = {
  id: `${sourceSectionId}-question-${newQuestionHash}`,
  title: newQuestionSummary,
  type: "section",
  content: newFullAnswer,
  depth: sourceNode.depth + 1,
  parentQuestion: newQuestion,
  fixed: false,
  // 配置: 元のセクションから一定距離離れた位置
  x: sourceNode.x + Math.cos(angle) * 400,
  y: sourceNode.y + Math.sin(angle) * 400,
  // ... その他のフィールド
};

// 2. 新しいセクションノードを生成（上記と同じロジック）

// 3. エッジを生成
const edges: GraphLink[] = [
  // 元のセクション → 新しい中心ノード
  {
    from: sourceNode.id,
    to: newCenterNode.id,
    type: "chat-context",
    relationType: "関連質問",
  },
  // 新しい中心ノード → 新しいセクションノード
  ...newSectionNodes.map(sectionNode => ({
    from: newCenterNode.id,
    to: sectionNode.id,
    type: "chat-context",
    relationType: "回答セクション",
  })),
];
```

### 4. 接続ルールの実装

```typescript
function shouldCreateEdge(fromNode: GraphNode, toNode: GraphNode): boolean {
  // 1. 自己接続は禁止
  if (fromNode.id === toNode.id) return false;
  
  // 2. 同じdepthのノード同士は接続しない（セクションノード同士など）
  if (fromNode.depth === toNode.depth && 
      fromNode.type === "section" && 
      toNode.type === "section") {
    return false;
  }
  
  // 3. 同じ質問から生成されたセクション同士は接続しない
  if (fromNode.parentQuestion === toNode.parentQuestion &&
      fromNode.depth === toNode.depth &&
      fromNode.type === "section" &&
      toNode.type === "section") {
    return false;
  }
  
  // 4. 循環接続をチェック（既存のエッジを確認）
  // ... 実装が必要
  
  return true;
}
```

### 5. キャッシュの実装

```typescript
// 質問のハッシュを生成
function hashQuestion(question: string): string {
  // SHA-256などでハッシュ化
  // または、シンプルに質問文を正規化して使用
  return btoa(question).replace(/[^a-zA-Z0-9]/g, '').substring(0, 20);
}

// キャッシュに保存
async function cacheAnswerSections(
  question: string,
  answerSections: AnswerSections
): Promise<void> {
  const questionHash = hashQuestion(question);
  const docRef = doc(db, "answerCache", questionHash);
  await setDoc(docRef, {
    ...answerSections,
    lastUpdated: Timestamp.now(),
  });
}

// キャッシュから取得
async function getCachedAnswerSections(
  question: string
): Promise<AnswerSections | null> {
  const questionHash = hashQuestion(question);
  const docRef = doc(db, "answerCache", questionHash);
  const docSnap = await getDoc(docRef);
  
  if (docSnap.exists()) {
    return docSnap.data() as AnswerSections;
  }
  return null;
}
```

---

## ⚠️ 注意事項

### 1. 後方互換性
- 既存の `word` タイプノードは表示可能にする
- 既存の `WordRelations` キャッシュは読み込み可能にする（移行期間中）
- 既存のマップデータは読み込み可能にする

### 2. パフォーマンス
- セクション数が多くなりすぎないように制限（3-7個）
- キャッシュの効率化（質問のハッシュ化）
- ノード数が増えすぎないように注意

### 3. エラーハンドリング
- AIがセクション分けに失敗した場合のフォールバック
- セクション数が0の場合の処理
- キャッシュの読み込みエラー時の処理

### 4. テストケース
- [ ] 最初の質問時のノード生成
- [ ] セクションからの拡張
- [ ] 同じセクションからの複数回の質問
- [ ] キャッシュの動作確認
- [ ] エラーハンドリングの確認

---

## 📚 参考資料

- 詳細な仕様: `SPEC_CHANGES.md`
- プロジェクトメモ: `PROJECT_MEMO.md`

---

## 🚀 実装の順序（推奨）

1. **データ構造の変更**（Phase 1）
   - 型定義を更新
   - インターフェースを作成

2. **API関数の変更**（Phase 1）
   - プロンプトを変更
   - 応答形式を変更

3. **キャッシュ戦略の変更**（Phase 2）
   - キャッシュ関数を更新

4. **ノード生成ロジックの変更**（Phase 3）
   - フックを更新
   - ノード生成ロジックを実装

5. **UI/UXの変更**（Phase 4）
   - コンポーネントを更新

6. **テストと検証**（Phase 5）
   - 各機能をテスト
   - バグ修正

---

## 💡 実装のヒント

1. **段階的な実装**: 一度にすべてを変更せず、段階的に実装する
2. **既存機能の保持**: 既存の機能は動作するように保つ（後方互換性）
3. **テストの重要性**: 各フェーズでテストを実施する
4. **エラーハンドリング**: エラーケースを考慮する
5. **パフォーマンス**: ノード数が増えすぎないように注意する


