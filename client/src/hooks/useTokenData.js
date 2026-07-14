import { useQuery } from '@tanstack/react-query';
import { tokens, scanner } from '../services/api';

export function useCharter() {
  return useQuery({
    queryKey: ['charter'],
    queryFn: () => scanner.getCharter(),
    staleTime: 300_000,
  });
}

export function useTokenData(mint) {
  return useQuery({
    queryKey: ['token', mint],
    queryFn: () => tokens.get(mint),
    staleTime: 30_000,
    enabled: !!mint,
  });
}

export function useTokenOHLCV(mint, interval = '15m', hours = 24) {
  return useQuery({
    queryKey: ['ohlcv', mint, interval, hours],
    queryFn: () => tokens.getOHLCV(mint, interval, hours),
    staleTime: 60_000,
    enabled: !!mint,
  });
}

export function useTokenReport(mint) {
  return useQuery({
    queryKey: ['report', mint],
    queryFn: () => tokens.getReport(mint),
    staleTime: 300_000,
    enabled: !!mint,
  });
}

export function useTokenHolders(mint) {
  return useQuery({
    queryKey: ['holders', mint],
    queryFn: () => tokens.getHolders(mint),
    staleTime: 120_000,
    enabled: !!mint,
  });
}
