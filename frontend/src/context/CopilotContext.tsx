/* eslint-disable react-refresh/only-export-components */
import React, { createContext, useContext, useState, useCallback } from 'react';

export interface CopilotContextState {
  activePage: string;
  dateRange: string;
  selectedArticleId: string | null;
  selectedMentionId: string | null;
  selectedIssueId: string | null;
}

interface CopilotBridgeValue extends CopilotContextState {
  setActivePageContext: (page: string) => void;
  setDateRangeContext: (range: string) => void;
  setSelectedArticleId: (id: string | null) => void;
  setSelectedMentionId: (id: string | null) => void;
  setSelectedIssueId: (id: string | null) => void;
  askCopilot: (prompt: string) => void;
}

const CopilotContext = createContext<CopilotBridgeValue | undefined>(undefined);

export const CopilotProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [activePage, setActivePage] = useState<string>('dashboard');
  const [dateRange, setDateRange] = useState<string>(() => localStorage.getItem('active-date-range') || '7d');
  const [selectedArticleId, setSelectedArticleId] = useState<string | null>(null);
  const [selectedMentionId, setSelectedMentionId] = useState<string | null>(null);
  const [selectedIssueId, setSelectedIssueId] = useState<string | null>(null);

  const setActivePageContext = useCallback((page: string) => {
    setActivePage(page);
    // Clear previous page-scoped entity focus cleanly when switching modules
    if (page !== 'news-media') setSelectedArticleId(null);
    if (page !== 'mentions') setSelectedMentionId(null);
    if (page !== 'action-center' && page !== 'priority-queue') setSelectedIssueId(null);
  }, []);

  const askCopilot = useCallback((prompt: string) => {
    window.dispatchEvent(new CustomEvent('brandpulse-ask-copilot', { detail: { prompt } }));
  }, []);

  return (
    <CopilotContext.Provider
      value={{
        activePage,
        dateRange,
        selectedArticleId,
        selectedMentionId,
        selectedIssueId,
        setActivePageContext,
        setDateRangeContext: setDateRange,
        setSelectedArticleId,
        setSelectedMentionId,
        setSelectedIssueId,
        askCopilot,
      }}
    >
      {children}
    </CopilotContext.Provider>
  );
};

export const useCopilotContext = (): CopilotBridgeValue => {
  const ctx = useContext(CopilotContext);
  if (!ctx) {
    return {
      activePage: 'dashboard',
      dateRange: '7d',
      selectedArticleId: null,
      selectedMentionId: null,
      selectedIssueId: null,
      setActivePageContext: () => {},
      setDateRangeContext: () => {},
      setSelectedArticleId: () => {},
      setSelectedMentionId: () => {},
      setSelectedIssueId: () => {},
      askCopilot: (prompt: string) =>
        window.dispatchEvent(new CustomEvent('brandpulse-ask-copilot', { detail: { prompt } })),
    };
  }
  return ctx;
};
