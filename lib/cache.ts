import { db } from "./firebase";
import { 
  doc, 
  getDoc, 
  setDoc, 
  updateDoc,
  collection, 
  addDoc, 
  getDocs, 
  query, 
  where,
  deleteDoc,
  Timestamp 
} from "firebase/firestore";
import { WordRelations } from "./gemini";

// 仕様: /artifacts/{appId}/public/data/words_cache/{word}
// 現在の実装: wordCache/{word} (簡易版、仕様に合わせて将来移行可能)
const CACHE_COLLECTION = "wordCache";

// 仕様: /artifacts/{appId}/users/{userId}/user_maps/{mapId}
// 現在の実装: capturedWords (コレクション形式、仕様に合わせて将来移行可能)
const CAPTURED_WORDS_COLLECTION = "capturedWords";
const USER_GRAPHS_COLLECTION = "userGraphs";
const SAVED_MAPS_COLLECTION = "savedMaps";

// キャッシュから関連語を取得
export async function getCachedWordRelations(word: string): Promise<WordRelations | null> {
  if (typeof window === "undefined") return null;
  
  // dbが初期化されていない場合はnullを返す
  if (!db) {
    console.warn("Firestore is not initialized. Skipping cache lookup.");
    return null;
  }
  
  try {
    const docRef = doc(db, CACHE_COLLECTION, word);
    const docSnap = await getDoc(docRef);
    
    if (docSnap.exists()) {
      return docSnap.data() as WordRelations;
    }
    return null;
  } catch (error: any) {
    // オフラインエラーや権限エラーは無視してnullを返す
    // これにより、キャッシュがない場合はGemini APIを呼び出す
    if (error?.code === "unavailable" || error?.message?.includes("offline")) {
      console.warn("Firestore is offline. Skipping cache lookup.");
      return null;
    }
    if (error?.code === "permission-denied" || error?.message?.includes("permissions")) {
      console.warn("Firestore permission denied. Please check security rules. Skipping cache lookup.");
      return null;
    }
    console.error("Error getting cached word relations:", error);
    return null;
  }
}

// 関連語をキャッシュに保存
export async function cacheWordRelations(relations: WordRelations): Promise<void> {
  if (typeof window === "undefined") return;
  
  // dbが初期化されていない場合は何もしない
  if (!db) {
    console.warn("Firestore is not initialized. Skipping cache save.");
    return;
  }
  
  try {
    const docRef = doc(db, CACHE_COLLECTION, relations.word);
    await setDoc(docRef, relations, { merge: true });
  } catch (error: any) {
    // オフラインエラーや権限エラーは無視（キャッシュはオプショナル）
    if (error?.code === "unavailable" || error?.message?.includes("offline")) {
      console.warn("Firestore is offline. Skipping cache save.");
      return;
    }
    if (error?.code === "permission-denied" || error?.message?.includes("permissions")) {
      console.warn("Firestore permission denied. Please check security rules. Skipping cache save.");
      return;
    }
    console.error("Error caching word relations:", error);
  }
}

// 単語の意味を更新
export async function updateWordMeaning(word: string, meaning: string): Promise<void> {
  if (typeof window === "undefined") return;
  
  if (!db) {
    throw new Error("Firestore is not initialized. Please check your Firebase configuration.");
  }
  
  try {
    const docRef = doc(db, CACHE_COLLECTION, word);
    const docSnap = await getDoc(docRef);
    
    if (docSnap.exists()) {
      // 既存のキャッシュを更新
      await updateDoc(docRef, {
        meaning: meaning,
      });
    } else {
      // キャッシュが存在しない場合は新規作成
      await setDoc(docRef, {
        word: word,
        meaning: meaning,
        relatedWords: [],
      });
    }
  } catch (error: any) {
    console.error("Error updating word meaning:", error);
    throw error;
  }
}

// 単語をキャプチャ（学習リストに追加）
export async function captureWord(word: string, meaning?: string): Promise<void> {
  if (typeof window === "undefined") return;
  
  // dbが初期化されていない場合はエラーを投げる
  if (!db) {
    throw new Error("Firestore is not initialized. Please check your Firebase configuration.");
  }
  
  try {
    // ユーザーIDは後で実装（今はローカルストレージで管理）
    const userId = localStorage.getItem("userId") || "anonymous";
    
    // Firestoreはundefinedをサポートしていないため、undefinedの場合はフィールドを除外
    const data: any = {
      userId,
      word,
      capturedAt: Timestamp.now(),
    };
    
    // meaningがundefinedでない場合のみ追加
    if (meaning !== undefined && meaning !== null) {
      data.meaning = meaning;
    }
    
    await addDoc(collection(db, CAPTURED_WORDS_COLLECTION), data);
  } catch (error: any) {
    console.error("Error capturing word:", error);
    throw error;
  }
}

// キャプチャした単語の一覧を取得（最新の意味も取得）
export async function getCapturedWords(userId?: string): Promise<Array<{
  id: string;
  word: string;
  meaning?: string;
  capturedAt: Date;
}>> {
  if (typeof window === "undefined") return [];
  
  // dbが初期化されていない場合は空配列を返す
  if (!db) {
    console.warn("Firestore is not initialized. Returning empty captured words list.");
    return [];
  }
  
  try {
    const targetUserId = userId || localStorage.getItem("userId") || "anonymous";
    const q = query(
      collection(db, CAPTURED_WORDS_COLLECTION),
      where("userId", "==", targetUserId)
    );
    
    const querySnapshot = await getDocs(q);
    const capturedWords = querySnapshot.docs.map((doc) => ({
      id: doc.id,
      word: doc.data().word,
      meaning: doc.data().meaning,
      capturedAt: doc.data().capturedAt?.toDate() || new Date(),
    }));
    
    // 各単語について、wordCacheから最新の意味を取得
    const wordsWithLatestMeaning = await Promise.all(
      capturedWords.map(async (word) => {
        try {
          const cachedRelations = await getCachedWordRelations(word.word);
          // キャッシュに最新の意味がある場合はそれを使用、なければキャプチャ時の意味を使用
          return {
            ...word,
            meaning: cachedRelations?.meaning || word.meaning,
          };
        } catch (error) {
          // エラーが発生した場合は、キャプチャ時の意味を使用
          console.warn(`Failed to get latest meaning for ${word.word}:`, error);
          return word;
        }
      })
    );
    
    return wordsWithLatestMeaning;
  } catch (error: any) {
    // オフラインエラーや権限エラーは空配列を返す
    if (error?.code === "unavailable" || error?.message?.includes("offline")) {
      console.warn("Firestore is offline. Returning empty captured words list.");
      return [];
    }
    if (error?.code === "permission-denied" || error?.message?.includes("permissions")) {
      console.warn("Firestore permission denied. Please check security rules. Returning empty captured words list.");
      return [];
    }
    console.error("Error getting captured words:", error);
    return [];
  }
}

// キャプチャした単語を削除（キャプチャ解除）
export async function uncaptureWord(word: string, userId?: string): Promise<void> {
  if (typeof window === "undefined") return;
  
  // dbが初期化されていない場合はエラーを投げる
  if (!db) {
    throw new Error("Firestore is not initialized. Please check your Firebase configuration.");
  }
  
  try {
    const targetUserId = userId || localStorage.getItem("userId") || "anonymous";
    const q = query(
      collection(db, CAPTURED_WORDS_COLLECTION),
      where("userId", "==", targetUserId),
      where("word", "==", word)
    );
    
    const querySnapshot = await getDocs(q);
    
    // 該当するすべてのドキュメントを削除（同じ単語が複数ある場合に対応）
    const deletePromises = querySnapshot.docs.map((doc) => deleteDoc(doc.ref));
    await Promise.all(deletePromises);
  } catch (error: any) {
    console.error("Error uncapturing word:", error);
    throw error;
  }
}

// グラフデータの型定義（NeuronMap.tsxと一致）
export interface GraphNode {
  id: string;
  word: string;
  meaning?: string;
  type?: "synonym" | "antonym" | "related";
  captured?: boolean;
  depth?: number;
  label: string;
  x?: number;
  y?: number;
  fixed?: boolean;
  opacity?: number;
  scale?: number;
  createdAt?: number;
}

export interface GraphLink {
  from: string;
  to: string;
  opacity?: number;
  createdAt?: number;
}

export interface GraphData {
  nodes: GraphNode[];
  edges: GraphLink[];
  centerWord?: string;
  updatedAt: Date;
}

// グラフデータをFirebaseに保存
export async function saveGraphData(
  graphData: { nodes: GraphNode[]; edges: GraphLink[]; centerWord?: string },
  userId?: string
): Promise<void> {
  if (typeof window === "undefined") return;
  
  if (!db) {
    console.warn("Firestore is not initialized. Skipping graph save.");
    return;
  }
  
  try {
    const targetUserId = userId || localStorage.getItem("userId") || "anonymous";
    const graphRef = doc(db, USER_GRAPHS_COLLECTION, targetUserId);
    
    // 位置情報を除いたノードデータを保存（位置は動的に計算されるため）
    const nodesToSave = graphData.nodes.map(({ x, y, ...node }) => node);
    
    await setDoc(graphRef, {
      nodes: nodesToSave,
      edges: graphData.edges,
      centerWord: graphData.centerWord,
      updatedAt: Timestamp.now(),
    }, { merge: true });
  } catch (error: any) {
    if (error?.code === "unavailable" || error?.message?.includes("offline")) {
      console.warn("Firestore is offline. Skipping graph save.");
      return;
    }
    if (error?.code === "permission-denied" || error?.message?.includes("permissions")) {
      console.warn("Firestore permission denied. Skipping graph save.");
      return;
    }
    console.error("Error saving graph data:", error);
  }
}

// Firebaseからグラフデータを読み込む
export async function loadGraphData(userId?: string): Promise<GraphData | null> {
  if (typeof window === "undefined") return null;
  
  if (!db) {
    console.warn("Firestore is not initialized. Returning null graph data.");
    return null;
  }
  
  try {
    const targetUserId = userId || localStorage.getItem("userId") || "anonymous";
    const graphRef = doc(db, USER_GRAPHS_COLLECTION, targetUserId);
    const docSnap = await getDoc(graphRef);
    
    if (docSnap.exists()) {
      const data = docSnap.data();
      return {
        nodes: data.nodes || [],
        edges: data.edges || [],
        centerWord: data.centerWord,
        updatedAt: data.updatedAt?.toDate() || new Date(),
      };
    }
    return null;
  } catch (error: any) {
    if (error?.code === "unavailable" || error?.message?.includes("offline")) {
      console.warn("Firestore is offline. Returning null graph data.");
      return null;
    }
    if (error?.code === "permission-denied" || error?.message?.includes("permissions")) {
      console.warn("Firestore permission denied. Returning null graph data.");
      return null;
    }
    console.error("Error loading graph data:", error);
    return null;
  }
}

// 保存されたマップセッションの型定義
export interface SavedMap {
  id: string;
  name: string;
  nodes: GraphNode[];
  edges: GraphLink[];
  centerWord?: string;
  createdAt: Date;
  updatedAt: Date;
}

// マップセッションを保存（既存のマップがある場合は上書き）
export async function saveMapSession(
  graphData: { nodes: GraphNode[]; edges: GraphLink[]; centerWord?: string },
  mapName?: string,
  userId?: string
): Promise<string> {
  if (typeof window === "undefined") {
    throw new Error("saveMapSession can only be called on the client side");
  }
  
  if (!db) {
    throw new Error("Firestore is not initialized. Please check your Firebase configuration.");
  }
  
  try {
    const targetUserId = userId || localStorage.getItem("userId") || "anonymous";
    
    // 位置情報を除いたノードデータを保存（位置は動的に計算されるため）
    const nodesToSave = graphData.nodes.map(({ x, y, ...node }) => node);
    
    // 同じcenterWordを持つ既存のマップを検索
    if (graphData.centerWord) {
      const existingMapsQuery = query(
        collection(db, SAVED_MAPS_COLLECTION),
        where("userId", "==", targetUserId),
        where("centerWord", "==", graphData.centerWord)
      );
      
      const existingMapsSnapshot = await getDocs(existingMapsQuery);
      
      if (!existingMapsSnapshot.empty) {
        // 既存のマップが見つかった場合、最初のマップを更新
        const existingMapDoc = existingMapsSnapshot.docs[0];
        const existingMapData = existingMapDoc.data();
        
        // マップ名が指定されている場合は更新、指定されていない場合は既存の名前を保持
        const name = mapName || existingMapData.name || `マップ ${new Date().toLocaleString("ja-JP")}`;
        
        await updateDoc(existingMapDoc.ref, {
          name,
          nodes: nodesToSave,
          edges: graphData.edges,
          centerWord: graphData.centerWord,
          updatedAt: Timestamp.now(),
          // createdAtは既存の値を保持
        });
        
        return existingMapDoc.id;
      }
    }
    
    // 既存のマップが見つからない場合、新しいマップを作成
    const name = mapName || `マップ ${new Date().toLocaleString("ja-JP")}`;
    
    const mapData = {
      userId: targetUserId,
      name,
      nodes: nodesToSave,
      edges: graphData.edges,
      centerWord: graphData.centerWord,
      createdAt: Timestamp.now(),
      updatedAt: Timestamp.now(),
    };
    
    const docRef = await addDoc(collection(db, SAVED_MAPS_COLLECTION), mapData);
    return docRef.id;
  } catch (error: any) {
    console.error("Error saving map session:", error);
    throw error;
  }
}

// 保存されたマップセッションの一覧を取得
export async function getSavedMaps(userId?: string): Promise<SavedMap[]> {
  if (typeof window === "undefined") return [];
  
  if (!db) {
    console.warn("Firestore is not initialized. Returning empty saved maps list.");
    return [];
  }
  
  try {
    const targetUserId = userId || localStorage.getItem("userId") || "anonymous";
    const q = query(
      collection(db, SAVED_MAPS_COLLECTION),
      where("userId", "==", targetUserId)
    );
    
    const querySnapshot = await getDocs(q);
    return querySnapshot.docs.map((doc) => {
      const data = doc.data();
      return {
        id: doc.id,
        name: data.name || "無題のマップ",
        nodes: data.nodes || [],
        edges: data.edges || [],
        centerWord: data.centerWord,
        createdAt: data.createdAt?.toDate() || new Date(),
        updatedAt: data.updatedAt?.toDate() || new Date(),
      };
    }).sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime()); // 更新日時の新しい順
  } catch (error: any) {
    if (error?.code === "unavailable" || error?.message?.includes("offline")) {
      console.warn("Firestore is offline. Returning empty saved maps list.");
      return [];
    }
    if (error?.code === "permission-denied" || error?.message?.includes("permissions")) {
      console.warn("Firestore permission denied. Returning empty saved maps list.");
      return [];
    }
    console.error("Error getting saved maps:", error);
    return [];
  }
}

// 保存されたマップセッションを取得
export async function getSavedMap(mapId: string, userId?: string): Promise<SavedMap | null> {
  if (typeof window === "undefined") return null;
  
  if (!db) {
    console.warn("Firestore is not initialized. Returning null saved map.");
    return null;
  }
  
  try {
    const targetUserId = userId || localStorage.getItem("userId") || "anonymous";
    const mapRef = doc(db, SAVED_MAPS_COLLECTION, mapId);
    const docSnap = await getDoc(mapRef);
    
    if (docSnap.exists()) {
      const data = docSnap.data();
      // ユーザーIDが一致するか確認
      if (data.userId !== targetUserId) {
        console.warn("Map does not belong to the current user.");
        return null;
      }
      return {
        id: docSnap.id,
        name: data.name || "無題のマップ",
        nodes: data.nodes || [],
        edges: data.edges || [],
        centerWord: data.centerWord,
        createdAt: data.createdAt?.toDate() || new Date(),
        updatedAt: data.updatedAt?.toDate() || new Date(),
      };
    }
    return null;
  } catch (error: any) {
    if (error?.code === "unavailable" || error?.message?.includes("offline")) {
      console.warn("Firestore is offline. Returning null saved map.");
      return null;
    }
    if (error?.code === "permission-denied" || error?.message?.includes("permissions")) {
      console.warn("Firestore permission denied. Returning null saved map.");
      return null;
    }
    console.error("Error getting saved map:", error);
    return null;
  }
}

// 保存されたマップセッションを削除
export async function deleteSavedMap(mapId: string, userId?: string): Promise<void> {
  if (typeof window === "undefined") return;
  
  if (!db) {
    throw new Error("Firestore is not initialized. Please check your Firebase configuration.");
  }
  
  try {
    const targetUserId = userId || localStorage.getItem("userId") || "anonymous";
    const mapRef = doc(db, SAVED_MAPS_COLLECTION, mapId);
    const docSnap = await getDoc(mapRef);
    
    if (!docSnap.exists()) {
      throw new Error("Map not found");
    }
    
    const data = docSnap.data();
    if (data.userId !== targetUserId) {
      throw new Error("You do not have permission to delete this map");
    }
    
    await deleteDoc(mapRef);
  } catch (error: any) {
    console.error("Error deleting saved map:", error);
    throw error;
  }
}

