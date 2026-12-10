import React, { useState } from 'react';
import { CheckCircle2, MapPin, Search, Star, X } from 'lucide-react';
import api from '../../services/api';
import { Badge, Button } from '../ui';

export interface PlaceCandidate {
  placeId: string;
  name: string;
  formattedAddress: string;
  rating: number | null;
  userRatingCount: number | null;
  googleMapsUri: string;
  websiteUri?: string;
  location: { lat: number; lng: number } | null;
  types?: string[];
}

interface PlaceLookupBoxProps {
  brandName: string;
  locationHint: string;
  selectedPlaceId: string;
  selectedPlaceName: string;
  selectedAddress: string;
  onSelectPlace: (candidate: PlaceCandidate | null) => void;
}

/**
 * Business identity confirmation widget backed by /api/brands/places/search (server-side Places API).
 */
export const PlaceLookupBox: React.FC<PlaceLookupBoxProps> = ({
  brandName,
  locationHint,
  selectedPlaceId,
  selectedPlaceName,
  selectedAddress,
  onSelectPlace,
}) => {
  const [searching, setSearching] = useState(false);
  const [candidates, setCandidates] = useState<PlaceCandidate[]>([]);
  const [statusMessage, setStatusMessage] = useState('');
  const [providerStatus, setProviderStatus] = useState<string>('');

  const handleLookup = async () => {
    const query = brandName.trim();
    if (!query) {
      setStatusMessage('Enter a brand or business name above first.');
      return;
    }
    setSearching(true);
    setStatusMessage('');
    try {
      const res = await api.get('/brands/places/search', {
        params: { query, location: locationHint.trim() || undefined },
      });
      setProviderStatus(res.data?.providerStatus || '');
      const list: PlaceCandidate[] = res.data?.data || [];
      setCandidates(list);
      if (!res.data?.success) {
        setStatusMessage(res.data?.message || 'Google Places lookup is currently unavailable.');
      } else if (list.length === 0) {
        setStatusMessage('No matching places returned for this name and location.');
      }
    } catch {
      setStatusMessage('Unable to search Google Places right now.');
    } finally {
      setSearching(false);
    }
  };

  return (
    <div className="rounded-xl border border-[#E2E8F0] bg-[#F7F8FC] p-3.5 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-xs font-bold text-[#111827] flex items-center gap-1.5">
            <MapPin className="h-3.5 w-3.5 text-[#635BFF]" />
            Business Location Identity (Optional)
          </p>
          <p className="text-[11px] text-[#64748B]">
            Link a specific Google Place ID to display that branch&apos;s verified Google rating and location.
          </p>
        </div>

        <Button
          type="button"
          variant="secondary"
          size="xs"
          loading={searching}
          onClick={handleLookup}
          leftIcon={<Search className="h-3.5 w-3.5 text-[#635BFF]" />}
        >
          Find Business
        </Button>
      </div>

      {selectedPlaceId && (
        <div className="rounded-xl border border-[#CCFBF1] bg-[#FFFFFF] px-3 py-2.5 flex items-start justify-between gap-2 text-xs">
          <div className="min-w-0 space-y-0.5">
            <div className="flex items-center gap-1.5 font-semibold text-[#0F766E]">
              <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">{selectedPlaceName || selectedPlaceId}</span>
            </div>
            {selectedAddress && (
              <p className="text-[11px] text-[#64748B] truncate">{selectedAddress}</p>
            )}
          </div>
          <button
            type="button"
            onClick={() => onSelectPlace(null)}
            title="Unlink location"
            className="text-[#64748B] hover:text-[#E11D48] p-1 rounded cursor-pointer shrink-0"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {statusMessage && (
        <p className="text-[11px] font-medium text-[#64748B]">
          {providerStatus === 'not_configured' ? 'Not Configured: ' : ''}
          {statusMessage}
        </p>
      )}

      {candidates.length > 0 && (
        <div className="space-y-1.5 max-h-48 overflow-y-auto pr-0.5">
          {candidates.map((cand) => {
            const isSelected = cand.placeId === selectedPlaceId;
            return (
              <button
                key={cand.placeId}
                type="button"
                onClick={() => onSelectPlace(cand)}
                className={`w-full text-left rounded-xl border px-3 py-2 transition-colors cursor-pointer ${
                  isSelected
                    ? 'border-[#635BFF] bg-[#EDE9FE]/60'
                    : 'border-[#E2E8F0] bg-[#FFFFFF] hover:border-[#C7D2FE]'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-[#111827] truncate">{cand.name}</p>
                    <p className="text-[11px] text-[#64748B] truncate">{cand.formattedAddress}</p>
                  </div>
                  {typeof cand.rating === 'number' && (
                    <Badge variant="neutral" size="sm" className="shrink-0">
                      <Star className="h-3 w-3 fill-current" />
                      {cand.rating.toFixed(1)}
                      {cand.userRatingCount !== null ? ` (${cand.userRatingCount})` : ''}
                    </Badge>
                  )}
                </div>
              </button>
            );
          })}
          <p className="text-[10px] text-[#64748B] pt-1">
            Powered by Google. Selecting a branch associates that specific location&apos;s rating — not the entire global brand.
          </p>
        </div>
      )}
    </div>
  );
};
