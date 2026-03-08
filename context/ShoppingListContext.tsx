import AsyncStorage from "@react-native-async-storage/async-storage";
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";

export interface ShoppingItem {
  id: string;
  name: string;
  completed: boolean;
  createdAt: number;
}

export interface Category {
  id: string;
  name: string;
  items: ShoppingItem[];
  createdAt: number;
}

interface ShoppingListContextValue {
  categories: Category[];
  addCategory: (name: string) => void;
  removeCategory: (categoryId: string) => void;
  renameCategory: (categoryId: string, newName: string) => void;
  addItem: (categoryId: string, name: string) => void;
  removeItem: (categoryId: string, itemId: string) => void;
  toggleItem: (categoryId: string, itemId: string) => void;
  totalItems: number;
  completedItems: number;
}

const ShoppingListContext = createContext<ShoppingListContextValue | null>(null);

const STORAGE_KEY = "@shopping_list_v1";

function makeId() {
  return Date.now().toString() + Math.random().toString(36).substr(2, 9);
}

export function ShoppingListProvider({ children }: { children: React.ReactNode }) {
  const [categories, setCategories] = useState<Category[]>([]);

  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY).then((raw) => {
      if (raw) {
        try {
          setCategories(JSON.parse(raw));
        } catch {
          // ignore
        }
      }
    });
  }, []);

  const persist = useCallback((cats: Category[]) => {
    AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(cats));
  }, []);

  const addCategory = useCallback(
    (name: string) => {
      const trimmed = name.trim();
      if (!trimmed) return;
      setCategories((prev) => {
        const next = [
          ...prev,
          { id: makeId(), name: trimmed, items: [], createdAt: Date.now() },
        ];
        persist(next);
        return next;
      });
    },
    [persist]
  );

  const removeCategory = useCallback(
    (categoryId: string) => {
      setCategories((prev) => {
        const next = prev.filter((c) => c.id !== categoryId);
        persist(next);
        return next;
      });
    },
    [persist]
  );

  const renameCategory = useCallback(
    (categoryId: string, newName: string) => {
      const trimmed = newName.trim();
      if (!trimmed) return;
      setCategories((prev) => {
        const next = prev.map((c) =>
          c.id === categoryId ? { ...c, name: trimmed } : c
        );
        persist(next);
        return next;
      });
    },
    [persist]
  );

  const addItem = useCallback(
    (categoryId: string, name: string) => {
      const trimmed = name.trim();
      if (!trimmed) return;
      setCategories((prev) => {
        const next = prev.map((c) =>
          c.id === categoryId
            ? {
                ...c,
                items: [
                  ...c.items,
                  { id: makeId(), name: trimmed, completed: false, createdAt: Date.now() },
                ],
              }
            : c
        );
        persist(next);
        return next;
      });
    },
    [persist]
  );

  const removeItem = useCallback(
    (categoryId: string, itemId: string) => {
      setCategories((prev) => {
        const next = prev.map((c) =>
          c.id === categoryId
            ? { ...c, items: c.items.filter((i) => i.id !== itemId) }
            : c
        );
        persist(next);
        return next;
      });
    },
    [persist]
  );

  const toggleItem = useCallback(
    (categoryId: string, itemId: string) => {
      setCategories((prev) => {
        const next = prev.map((c) =>
          c.id === categoryId
            ? {
                ...c,
                items: c.items.map((i) =>
                  i.id === itemId ? { ...i, completed: !i.completed } : i
                ),
              }
            : c
        );
        persist(next);
        return next;
      });
    },
    [persist]
  );

  const { totalItems, completedItems } = useMemo(() => {
    let total = 0;
    let completed = 0;
    for (const cat of categories) {
      total += cat.items.length;
      completed += cat.items.filter((i) => i.completed).length;
    }
    return { totalItems: total, completedItems: completed };
  }, [categories]);

  const value = useMemo(
    () => ({
      categories,
      addCategory,
      removeCategory,
      renameCategory,
      addItem,
      removeItem,
      toggleItem,
      totalItems,
      completedItems,
    }),
    [
      categories,
      addCategory,
      removeCategory,
      renameCategory,
      addItem,
      removeItem,
      toggleItem,
      totalItems,
      completedItems,
    ]
  );

  return (
    <ShoppingListContext.Provider value={value}>
      {children}
    </ShoppingListContext.Provider>
  );
}

export function useShoppingList() {
  const ctx = useContext(ShoppingListContext);
  if (!ctx) throw new Error("useShoppingList must be inside ShoppingListProvider");
  return ctx;
}
