import { useState, useEffect } from 'react';
import { User } from '@supabase/supabase-js';
import { createClient } from '@/utils/supabase/client';
import { toast } from 'sonner';

export const useAuth = () => {
    const [user, setUser] = useState<User | null>(null);
    const [loading, setLoading] = useState(true);
    const supabase = createClient();

    useEffect(() => {
        // 1. 現在のセッション確認
        const checkUser = async () => {
            try {
                const { data: { user } } = await supabase.auth.getUser();
                setUser(user);
            } catch (error) {
                console.error(error);
            } finally {
                setLoading(false);
            }
        };
        checkUser();

        // 2. 状態監視
        const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
            setUser(session?.user ?? null);
            setLoading(false);
        });

        return () => subscription.unsubscribe();
    }, []);

    const loginWithGoogle = async () => {
        try {
            await supabase.auth.signInWithOAuth({
                provider: 'google',
                options: {
                    queryParams: {
                        prompt: 'select_account',
                    },
                    redirectTo: `${location.origin}/auth/callback`,
                },
            });
        } catch (error) {
            toast.error("ログインに失敗しました");
        }
    };

    const logout = async () => {
        try {
            await supabase.auth.signOut();
            setUser(null);
            toast.success("ログアウトしました");
        } catch (error) {
            toast.error("ログアウトに失敗しました");
        }
    };

    return { user, loading, loginWithGoogle, logout };
};
