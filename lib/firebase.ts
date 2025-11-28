import { initializeApp, getApps, FirebaseApp } from "firebase/app";
import { getFirestore, Firestore } from "firebase/firestore";
import { getAuth, Auth } from "firebase/auth";

let app: FirebaseApp | undefined;
let db: Firestore | undefined;
let auth: Auth | undefined;

// クライアントサイドでのみFirebaseを初期化
if (typeof window !== "undefined") {
  try {
    const firebaseConfig = {
      apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
      authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
      projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
      storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
      messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
      appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
    };

    // 環境変数の検証（authDomainも必須）
    if (!firebaseConfig.apiKey || !firebaseConfig.projectId || !firebaseConfig.authDomain) {
      console.log("Firebase configuration missing. Running in offline mode.");
      // Do not initialize app, db, or auth
    } else {
      if (!getApps().length) {
        app = initializeApp(firebaseConfig);
        console.log("✓ Firebase初期化成功");
      } else {
        app = getApps()[0];
      }
      db = getFirestore(app);
      auth = getAuth(app);
      console.log("✓ Firebase認証初期化成功");
    }
  } catch (error) {
    console.error("Firebase初期化エラー:", error);
    app = undefined;
    db = undefined;
    auth = undefined;
  }
}

export { db, auth };

