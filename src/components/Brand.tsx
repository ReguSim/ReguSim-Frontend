import { ShieldCheck } from 'lucide-react';

interface BrandProps {
  compact?: boolean;
}

export function Brand({ compact = false }: BrandProps) {
  return (
    <div className="brand" aria-label="ReguSim NewGen">
      <span className="brand__mark" aria-hidden="true">
        <ShieldCheck size={20} strokeWidth={1.9} />
      </span>
      {!compact && (
        <span className="brand__copy">
          <strong>ReguSim</strong>
          <small>NewGen · Policy Lab</small>
        </span>
      )}
    </div>
  );
}
