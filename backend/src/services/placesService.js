import axios from 'axios';
import logger from '../config/logger.js';

const PLACES_NEW_BASE = 'https://places.googleapis.com/v1';
const PLACES_LEGACY_BASE = 'https://maps.googleapis.com/maps/api/place';
const TIMEOUT_MS = 10000;
const CACHE_TTL_MS = 10 * 60 * 1000; // Short-lived in-memory display cache only (no restricted review DB persistence)

const detailsCache = new Map();

const getApiKey = () => {
  const key = (process.env.GOOGLE_PLACES_API_KEY || '').trim();
  if (!key || key === 'PLACEHOLDER' || key.startsWith('your_')) return '';
  return key;
};

/**
 * Classifies Google Places API errors cleanly without leaking credentials.
 */
const classifyPlacesError = (err) => {
  const status = err?.response?.status;
  const apiMsg = err?.response?.data?.error?.message || err?.response?.data?.error_message || err?.message || 'Unknown error';
  const lower = String(apiMsg).toLowerCase();

  if (status === 429 || lower.includes('quota') || lower.includes('over_query_limit')) {
    return { status: 'rate_limited', message: 'Google Places API quota or rate limit reached.' };
  }
  if (status === 403 || status === 401 || lower.includes('denied') || lower.includes('billing') || lower.includes('not activated')) {
    return {
      status: 'authorization_required',
      message: 'Google Places API request was denied by API restrictions, key permissions, or billing status.',
    };
  }
  return { status: 'unavailable', message: `Google Places temporarily unavailable (${status || 'network'}).` };
};

/**
 * Search matching Google Places business candidates for brand disambiguation.
 * Returns normalized lightweight candidates without exposing API keys.
 */
export const searchBusinessPlaces = async (query, locationHint = '') => {
  const apiKey = getApiKey();
  if (!apiKey) {
    return {
      ok: false,
      providerStatus: 'not_configured',
      message: 'GOOGLE_PLACES_API_KEY is not configured on the server.',
      candidates: [],
    };
  }

  const textQuery = [String(query || '').trim(), String(locationHint || '').trim()]
    .filter(Boolean)
    .join(' ');
  if (!textQuery) {
    return { ok: false, providerStatus: 'unavailable', message: 'Search query is required.', candidates: [] };
  }

  // Try Places API (New) first
  try {
    const res = await axios.post(
      `${PLACES_NEW_BASE}/places:searchText`,
      { textQuery, maxResultCount: 6 },
      {
        timeout: TIMEOUT_MS,
        headers: {
          'Content-Type': 'application/json',
          'X-Goog-Api-Key': apiKey,
          'X-Goog-FieldMask':
            'places.id,places.displayName,places.formattedAddress,places.rating,places.userRatingCount,places.googleMapsUri,places.location,places.types,places.websiteUri',
        },
      }
    );

    const places = Array.isArray(res.data?.places) ? res.data.places : [];
    return {
      ok: true,
      providerStatus: 'connected',
      message: places.length > 0 ? `Found ${places.length} matching place(s).` : 'No matching places found.',
      candidates: places.map((p) => ({
        placeId: p.id,
        name: p.displayName?.text || textQuery,
        formattedAddress: p.formattedAddress || '',
        rating: typeof p.rating === 'number' ? p.rating : null,
        userRatingCount: typeof p.userRatingCount === 'number' ? p.userRatingCount : null,
        googleMapsUri: p.googleMapsUri || '',
        websiteUri: p.websiteUri || '',
        location: p.location ? { lat: p.location.latitude, lng: p.location.longitude } : null,
        types: Array.isArray(p.types) ? p.types.slice(0, 4) : [],
      })),
    };
  } catch (newErr) {
    const newStatus = newErr?.response?.status;
    logger.warn(`[PlacesService] Places API (New) search fallback check (HTTP ${newStatus || 'network'})`);

    // Fallback to Legacy Text Search endpoint if legacy Places API is enabled on this key
    try {
      const legRes = await axios.get(`${PLACES_LEGACY_BASE}/textsearch/json`, {
        timeout: TIMEOUT_MS,
        params: { query: textQuery, key: apiKey },
      });

      const legStatus = legRes.data?.status;
      if (legStatus === 'OK' || legStatus === 'ZERO_RESULTS') {
        const results = Array.isArray(legRes.data?.results) ? legRes.data.results.slice(0, 6) : [];
        return {
          ok: true,
          providerStatus: 'connected',
          message: results.length > 0 ? `Found ${results.length} matching place(s).` : 'No matching places found.',
          candidates: results.map((p) => ({
            placeId: p.place_id,
            name: p.name || textQuery,
            formattedAddress: p.formatted_address || '',
            rating: typeof p.rating === 'number' ? p.rating : null,
            userRatingCount: typeof p.user_ratings_total === 'number' ? p.user_ratings_total : null,
            googleMapsUri: `https://www.google.com/maps/place/?q=place_id:${encodeURIComponent(p.place_id)}`,
            websiteUri: '',
            location: p.geometry?.location || null,
            types: Array.isArray(p.types) ? p.types.slice(0, 4) : [],
          })),
        };
      }

      const classified = classifyPlacesError({
        response: { status: legStatus === 'OVER_QUERY_LIMIT' ? 429 : 403, data: { error_message: legRes.data?.error_message || legStatus } },
      });
      return {
        ok: false,
        providerStatus: classified.status,
        message: legRes.data?.error_message || classified.message,
        candidates: [],
      };
    } catch (legErr) {
      const classified = classifyPlacesError(legErr || newErr);
      return {
        ok: false,
        providerStatus: classified.status,
        message: classified.message,
        candidates: [],
      };
    }
  }
};

/**
 * Fetches live Place details & limited review sample (up to 5 reviews returned by Google Places).
 * Results are cached strictly in short-TTL memory to respect Google Maps storage/AI restrictions.
 */
export const fetchPlaceDetailsAndSampleReviews = async (placeId, { forceRefresh = false } = {}) => {
  const apiKey = getApiKey();
  if (!apiKey) {
    return {
      ok: false,
      providerStatus: 'not_configured',
      message: 'GOOGLE_PLACES_API_KEY is not configured on the server.',
      place: null,
    };
  }
  if (!placeId || !String(placeId).trim()) {
    return {
      ok: false,
      providerStatus: 'authorization_required',
      message: 'No Google Place ID associated with this brand yet.',
      place: null,
    };
  }

  const cleanId = String(placeId).trim();
  const cached = detailsCache.get(cleanId);
  if (!forceRefresh && cached && Date.now() - cached.cachedAt < CACHE_TTL_MS) {
    return { ...cached.payload, fromCache: true };
  }

  try {
    const res = await axios.get(`${PLACES_NEW_BASE}/places/${encodeURIComponent(cleanId)}`, {
      timeout: TIMEOUT_MS,
      headers: {
        'X-Goog-Api-Key': apiKey,
        'X-Goog-FieldMask':
          'id,displayName,formattedAddress,rating,userRatingCount,googleMapsUri,websiteUri,location,reviews',
      },
    });

    const p = res.data || {};
    const reviews = Array.isArray(p.reviews)
      ? p.reviews.map((r) => ({
          authorName: r.authorAttribution?.displayName || 'Google Reviewer',
          authorUri: r.authorAttribution?.uri || '',
          authorPhotoUri: r.authorAttribution?.photoUri || '',
          rating: typeof r.rating === 'number' ? r.rating : null,
          text: r.originalText?.text || r.text?.text || '',
          languageCode: r.originalText?.languageCode || r.text?.languageCode || '',
          relativePublishTimeDescription: r.relativePublishTimeDescription || '',
          publishTime: r.publishTime || null,
          googleMapsReviewUri: r.googleMapsUri || p.googleMapsUri || '',
        }))
      : [];

    const payload = {
      ok: true,
      providerStatus: 'connected',
      fromCache: false,
      fetchedAt: new Date().toISOString(),
      place: {
        placeId: p.id || cleanId,
        name: p.displayName?.text || '',
        formattedAddress: p.formattedAddress || '',
        rating: typeof p.rating === 'number' ? p.rating : null,
        userRatingCount: typeof p.userRatingCount === 'number' ? p.userRatingCount : null,
        googleMapsUri: p.googleMapsUri || `https://www.google.com/maps/place/?q=place_id:${encodeURIComponent(cleanId)}`,
        websiteUri: p.websiteUri || '',
        location: p.location ? { lat: p.location.latitude, lng: p.location.longitude } : null,
        reviews,
        attribution: 'Powered by Google',
        coverageLimitation:
          'Google Places API returns at most 5 sample reviews per location. Sample reviews are not persisted long-term or sent to external AI models, and do not represent a full statistical distribution.',
      },
    };
    detailsCache.set(cleanId, { cachedAt: Date.now(), payload });
    return payload;
  } catch (newErr) {
    // Fallback to Legacy Place Details
    try {
      const legRes = await axios.get(`${PLACES_LEGACY_BASE}/details/json`, {
        timeout: TIMEOUT_MS,
        params: {
          place_id: cleanId,
          fields: 'place_id,name,formatted_address,rating,user_ratings_total,url,website,geometry,reviews',
          key: apiKey,
        },
      });

      const legStatus = legRes.data?.status;
      if (legStatus === 'OK' && legRes.data?.result) {
        const r = legRes.data.result;
        const reviews = Array.isArray(r.reviews)
          ? r.reviews.map((rev) => ({
              authorName: rev.author_name || 'Google Reviewer',
              authorUri: rev.author_url || '',
              authorPhotoUri: rev.profile_photo_url || '',
              rating: typeof rev.rating === 'number' ? rev.rating : null,
              text: rev.text || '',
              languageCode: rev.language || '',
              relativePublishTimeDescription: rev.relative_time_description || '',
              publishTime: rev.time ? new Date(rev.time * 1000).toISOString() : null,
              googleMapsReviewUri: r.url || '',
            }))
          : [];

        const payload = {
          ok: true,
          providerStatus: 'connected',
          fromCache: false,
          fetchedAt: new Date().toISOString(),
          place: {
            placeId: r.place_id || cleanId,
            name: r.name || '',
            formattedAddress: r.formatted_address || '',
            rating: typeof r.rating === 'number' ? r.rating : null,
            userRatingCount: typeof r.user_ratings_total === 'number' ? r.user_ratings_total : null,
            googleMapsUri: r.url || `https://www.google.com/maps/place/?q=place_id:${encodeURIComponent(cleanId)}`,
            websiteUri: r.website || '',
            location: r.geometry?.location || null,
            reviews,
            attribution: 'Powered by Google',
            coverageLimitation:
              'Google Places API returns at most 5 sample reviews per location. Sample reviews are not persisted long-term or sent to external AI models, and do not represent a full statistical distribution.',
          },
        };
        detailsCache.set(cleanId, { cachedAt: Date.now(), payload });
        return payload;
      }

      const classified = classifyPlacesError({
        response: { status: legStatus === 'OVER_QUERY_LIMIT' ? 429 : 403, data: { error_message: legRes.data?.error_message || legStatus } },
      });
      return {
        ok: false,
        providerStatus: classified.status,
        message: legRes.data?.error_message || classified.message,
        place: null,
      };
    } catch (legErr) {
      const classified = classifyPlacesError(legErr || newErr);
      return { ok: false, providerStatus: classified.status, message: classified.message, place: null };
    }
  }
};
