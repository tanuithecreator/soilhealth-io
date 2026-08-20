import { create } from 'zustand';
import { type SearchResult } from '@soilhealth/shared';

// ── State ──

interface SearchState {
  query: string;
  suggestions: SearchResult[];
  history: string[];
  isSearching: boolean;
}

// ── Actions ──

interface SearchActions {
  setQuery: (query: string) => void;
  setSuggestions: (suggestions: SearchResult[]) => void;
  addToHistory: (query: string) => void;
  setSearching: (searching: boolean) => void;
}

const MAX_HISTORY = 10;

// ── Store ──

export const useSearchStore = create<SearchState & SearchActions>()(
  (set) => ({
    // State defaults
    query: '',
    suggestions: [],
    history: [],
    isSearching: false,

    // Actions
    setQuery: (query) => set({ query }),
    setSuggestions: (suggestions) => set({ suggestions }),
    addToHistory: (query) =>
      set((state) => {
        // Avoid duplicates; move existing entry to front
        const filtered = state.history.filter((q) => q !== query);
        return { history: [query, ...filtered].slice(0, MAX_HISTORY) };
      }),
    setSearching: (searching) => set({ isSearching: searching }),
  }),
);
