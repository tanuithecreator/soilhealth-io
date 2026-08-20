'use client';

import { useState, useRef, useEffect, useCallback } from 'react';
import { useSearchStore } from '@/stores/search-store';
import { useSearch, type SearchResponse } from '@/lib/use-soil-query';

export function SmartSearchBar() {
  const { query, setQuery, history, isSearching, addToHistory } = useSearchStore();
  const { executeSearch } = useSearch();
  const [isFocused, setIsFocused] = useState(false);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [suggestions, setSuggestions] = useState<SearchResponse['suggestions']>([]);
  const inputRef = useRef<HTMLInputElement>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout>>(undefined);

  // Debounced suggestion fetching
  useEffect(() => {
    if (query.length < 2) {
      setSuggestions([]);
      return;
    }

    clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(async () => {
      try {
        const res = await fetch(`/api/search?q=${encodeURIComponent(query)}`);
        if (res.ok) {
          const data: SearchResponse = await res.json();
          setSuggestions(data.suggestions || []);
        }
      } catch {
        // Silently fail for suggestions
      }
    }, 300);

    return () => clearTimeout(debounceRef.current);
  }, [query]);

  const handleSubmit = useCallback(
    async (e?: React.FormEvent) => {
      e?.preventDefault();
      if (!query.trim()) return;

      setShowSuggestions(false);
      addToHistory(query.trim());
      await executeSearch(query.trim());
    },
    [query, executeSearch, addToHistory],
  );

  const handleSuggestionClick = useCallback(
    async (suggestion: SearchResponse['suggestions'][0]) => {
      setQuery(suggestion.displayName);
      setShowSuggestions(false);
      addToHistory(suggestion.displayName);

      await executeSearch(suggestion.displayName);
    },
    [setQuery, addToHistory, executeSearch],
  );

  const handleHistoryClick = useCallback(
    async (item: string) => {
      setQuery(item);
      setShowSuggestions(false);
      await executeSearch(item);
    },
    [setQuery, executeSearch],
  );

  useEffect(() => {
    setShowSuggestions(
      isFocused && (query.length > 0 || history.length > 0),
    );
  }, [isFocused, query, history]);

  return (
    <div className="relative w-full">
      <form onSubmit={handleSubmit} className="relative">
        <div
          className={`flex items-center gap-2 px-3 py-2 rounded-lg border transition-colors ${
            isFocused
              ? 'border-accent bg-bg-primary'
              : 'border-border bg-bg-tertiary hover:border-border-hover'
          }`}
        >
          <svg
            className="w-4 h-4 text-text-muted shrink-0"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth={2}
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="m21 21-5.197-5.197m0 0A7.5 7.5 0 1 0 5.196 5.196a7.5 7.5 0 0 0 10.607 10.607Z"
            />
          </svg>

          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onFocus={() => setIsFocused(true)}
            onBlur={() => setTimeout(() => setIsFocused(false), 200)}
            placeholder='Search soil data... e.g. "pH in Nairobi"'
            className="flex-1 bg-transparent text-sm text-text-primary placeholder:text-text-muted outline-none min-w-0"
          />

          {isSearching && (
            <div className="w-4 h-4 border-2 border-accent/30 border-t-accent rounded-full animate-spin shrink-0" />
          )}

          {query && !isSearching && (
            <button
              type="button"
              onClick={() => {
                setQuery('');
                setSuggestions([]);
              }}
              className="text-text-muted hover:text-text-primary transition-colors shrink-0"
            >
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M6 18 18 6M6 6l12 12" />
              </svg>
            </button>
          )}
        </div>
      </form>

      {/* Dropdown */}
      {showSuggestions && (
        <div className="absolute top-full left-0 right-0 mt-1 bg-bg-secondary border border-border rounded-lg shadow-lg overflow-hidden z-50 max-h-72 overflow-y-auto animate-fade-in">
          {/* Recent searches (when input is empty) */}
          {query.length === 0 && history.length > 0 && (
            <>
              <div className="px-3 py-2 text-xs text-text-muted font-medium uppercase tracking-wider">
                Recent searches
              </div>
              {history.map((item, i) => (
                <button
                  key={i}
                  className="flex items-center gap-2 w-full px-3 py-2.5 text-sm text-text-secondary hover:bg-bg-tertiary hover:text-text-primary transition-colors"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => handleHistoryClick(item)}
                >
                  <svg className="w-3.5 h-3.5 text-text-muted shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M12 6v6h4.5m4.5 0a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z" />
                  </svg>
                  <span className="truncate">{item}</span>
                </button>
              ))}
            </>
          )}

          {/* Geocoding suggestions */}
          {query.length > 0 && suggestions.length > 0 && (
            <>
              <div className="px-3 py-2 text-xs text-text-muted font-medium uppercase tracking-wider">
                Locations
              </div>
              {suggestions.map((s, i) => (
                <button
                  key={i}
                  className="flex items-center gap-2 w-full px-3 py-2.5 text-sm text-text-secondary hover:bg-bg-tertiary hover:text-text-primary transition-colors"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => handleSuggestionClick(s)}
                >
                  <svg className="w-3.5 h-3.5 text-accent shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M15 10.5a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z" />
                    <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 10.5c0 7.142-7.5 11.25-7.5 11.25S4.5 17.642 4.5 10.5a7.5 7.5 0 1 1 15 0Z" />
                  </svg>
                  <span className="truncate">{s.displayName}</span>
                  <span className="text-[10px] text-text-muted ml-auto shrink-0 font-mono">
                    {s.lat.toFixed(2)}, {s.lng.toFixed(2)}
                  </span>
                </button>
              ))}
            </>
          )}

          {/* Fallback: search for the typed query */}
          {query.length > 0 && (
            <button
              className="flex items-center gap-2 w-full px-3 py-2.5 text-sm text-text-secondary hover:bg-bg-tertiary hover:text-text-primary transition-colors border-t border-border/50"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => handleSubmit()}
            >
              <svg className="w-3.5 h-3.5 text-text-muted shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="m21 21-5.197-5.197m0 0A7.5 7.5 0 1 0 5.196 5.196a7.5 7.5 0 0 0 10.607 10.607Z" />
              </svg>
              <span className="truncate">
                Search for <strong>&quot;{query}&quot;</strong>
              </span>
            </button>
          )}
        </div>
      )}
    </div>
  );
}
