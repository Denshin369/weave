import { db } from "./firebase";
import {
    collection,
    doc,
    getDoc,
    getDocs,
    addDoc,
    updateDoc,
    deleteDoc,
    query,
    where,
    orderBy,
    Timestamp,
    serverTimestamp,
    arrayUnion,
} from "firebase/firestore";
import { Chat, Message } from "@/types/graph";

const CHATS_COLLECTION = "chats";

// Create a new chat session
export async function createChat(userId: string, initialMessage?: Message): Promise<string> {
    if (!db) throw new Error("Firestore is not initialized");

    try {
        const chatData: any = {
            userId,
            title: initialMessage ? (initialMessage.content.slice(0, 30) + (initialMessage.content.length > 30 ? "..." : "")) : "New Chat",
            messages: initialMessage ? [initialMessage] : [],
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
        };

        const docRef = await addDoc(collection(db, CHATS_COLLECTION), chatData);
        return docRef.id;
    } catch (error) {
        console.error("Error creating chat:", error);
        throw error;
    }
}

// Get all chats for a user
export async function getChats(userId: string): Promise<Chat[]> {
    if (!db) return [];

    try {
        const q = query(
            collection(db, CHATS_COLLECTION),
            where("userId", "==", userId),
            orderBy("updatedAt", "desc")
        );

        const querySnapshot = await getDocs(q);
        return querySnapshot.docs.map((doc) => {
            const data = doc.data();
            return {
                id: doc.id,
                userId: data.userId,
                title: data.title || "New Chat",
                messages: data.messages || [],
                createdAt: data.createdAt?.toDate() || new Date(),
                updatedAt: data.updatedAt?.toDate() || new Date(),
            };
        });
    } catch (error) {
        console.error("Error getting chats:", error);
        return [];
    }
}

// Get a specific chat by ID
export async function getChat(chatId: string): Promise<Chat | null> {
    if (!db) return null;

    try {
        const docRef = doc(db, CHATS_COLLECTION, chatId);
        const docSnap = await getDoc(docRef);

        if (docSnap.exists()) {
            const data = docSnap.data();
            return {
                id: docSnap.id,
                userId: data.userId,
                title: data.title || "New Chat",
                messages: data.messages || [],
                createdAt: data.createdAt?.toDate() || new Date(),
                updatedAt: data.updatedAt?.toDate() || new Date(),
            };
        }
        return null;
    } catch (error) {
        console.error("Error getting chat:", error);
        return null;
    }
}

// Save a message to a chat
export async function saveMessage(chatId: string, message: Message): Promise<void> {
    if (!db) throw new Error("Firestore is not initialized");

    try {
        const chatRef = doc(db, CHATS_COLLECTION, chatId);

        // If it's the first user message and title is default, update title
        if (message.role === "user") {
            const chatSnap = await getDoc(chatRef);
            if (chatSnap.exists()) {
                const data = chatSnap.data();
                if (data.messages.length === 0 || data.title === "New Chat") {
                    await updateDoc(chatRef, {
                        title: message.content.slice(0, 30) + (message.content.length > 30 ? "..." : "")
                    });
                }
            }
        }

        await updateDoc(chatRef, {
            messages: arrayUnion(message),
            updatedAt: serverTimestamp(),
        });
    } catch (error) {
        console.error("Error saving message:", error);
        throw error;
    }
}

// Delete a chat
export async function deleteChat(chatId: string): Promise<void> {
    if (!db) throw new Error("Firestore is not initialized");

    try {
        await deleteDoc(doc(db, CHATS_COLLECTION, chatId));
    } catch (error) {
        console.error("Error deleting chat:", error);
        throw error;
    }
}

// Update chat title
export async function updateChatTitle(chatId: string, title: string): Promise<void> {
    if (!db) throw new Error("Firestore is not initialized");

    try {
        await updateDoc(doc(db, CHATS_COLLECTION, chatId), {
            title,
            updatedAt: serverTimestamp(),
        });
    } catch (error) {
        console.error("Error updating chat title:", error);
        throw error;
    }
}
