import { useContext } from 'react';
import { ReguSimContext, type ReguSimContextValue } from './ReguSimContext';

export function useReguSim(): ReguSimContextValue {
  const context = useContext(ReguSimContext);
  if (!context) throw new Error('useReguSim harus digunakan di dalam ReguSimProvider.');
  return context;
}
