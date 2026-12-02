import React, { useMemo, useState } from 'react';
import { User } from 'firebase/auth';
import { collection, deleteDoc, doc, serverTimestamp, writeBatch } from 'firebase/firestore';
import { MessageSquarePlus, Star, Trash2 } from 'lucide-react';
import { db } from '../firebase';
import { BASELINE_SUPPLIERS } from '../data/saCatalog';
import { handleFirestoreError, OperationType } from '../lib/firestoreError';
import {
  DeliverySpeedRating,
  OrderRecord,
  ReviewRecord,
  SupplierRecord,
  VALIDATION_LIMITS,
} from '../types/electrical';

interface ReviewsSectionProps {
  reviews: ReviewRecord[];
  suppliers: SupplierRecord[];
  orders: OrderRecord[];
  user: User | null;
  onSignIn: () => Promise<void>;
  hasCloudData: boolean;
}

const DELIVERY_SPEEDS: DeliverySpeedRating[] = [
  'Same-Day',
  'Next-Day',
  'Collection',
  'Delayed',
];

const ADMIN_EMAIL = 'bradley.kznelectricalsuppliers@gmail.com';

export const ReviewsSection: React.FC<ReviewsSectionProps> = ({
  reviews,
  suppliers,
  orders,
  user,
  onSignIn,
  hasCloudData,
}) => {
  const [filterSupplierId, setFilterSupplierId] = useState<string>('all');
  const [filterRating, setFilterRating] = useState<number>(0);

  // Review submission form state
  const [supplierId, setSupplierId] = useState<string>(suppliers[0]?.id || 'sup_jhb_selby');
  const [authorName, setAuthorName] = useState<string>(user?.displayName || '');
  const [rating, setRating] = useState<number>(5);
  const [deliverySpeed, setDeliverySpeed] = useState<DeliverySpeedRating>('Same-Day');
  const [title, setTitle] = useState<string>('');
  const [comment, setComment] = useState<string>('');
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [submitMessage, setSubmitMessage] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const stats = useMemo(() => {
    const total = reviews.length;
    if (total === 0) {
      return { average: 0, total: 0, breakdown: [5, 4, 3, 2, 1].map((s) => ({ star: s, count: 0, pct: 0 })) };
    }
    const sum = reviews.reduce((acc, r) => acc + r.rating, 0);
    const breakdown = [5, 4, 3, 2, 1].map((star) => {
      const count = reviews.filter((r) => r.rating === star).length;
      return { star, count, pct: Math.round((count / total) * 100) };
    });
    return {
      average: sum / total,
      total,
      breakdown,
    };
  }, [reviews]);

  const filteredReviews = useMemo(() => {
    return reviews.filter((r) => {
      if (filterSupplierId !== 'all' && r.supplierId !== filterSupplierId) return false;
      if (filterRating > 0 && r.rating !== filterRating) return false;
      return true;
    });
  }, [reviews, filterSupplierId, filterRating]);

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      await onSignIn();
      return;
    }

    setSubmitError(null);
    setSubmitMessage(null);

    const targetSup =
      suppliers.find((s) => s.id === supplierId) ||
      BASELINE_SUPPLIERS.find((s) => s.id === supplierId) ||
      suppliers[0];

    if (!targetSup) {
      setSubmitError('Please select a South African supplier branch to review.');
      return;
    }

    const cleanAuthor = (authorName.trim() || user.displayName || 'Verified Buyer').slice(
      0,
      VALIDATION_LIMITS.AUTHOR_NAME_MAX
    );
    const cleanTitle = title.trim().slice(0, VALIDATION_LIMITS.REVIEW_TITLE_MAX);
    const cleanComment = comment.trim().slice(0, VALIDATION_LIMITS.REVIEW_COMMENT_MAX);

    if (cleanAuthor.length < 2) {
      setSubmitError('Please enter your name or contractor company name.');
      return;
    }
    if (cleanTitle.length < 3) {
      setSubmitError('Please enter a short headline (at least 3 characters).');
      return;
    }
    if (cleanComment.length < 10) {
      setSubmitError('Please share at least 10 characters about stock accuracy, pricing, or delivery.');
      return;
    }

    setSubmitting(true);
    try {
      const batch = writeBatch(db);

      // Ensure referenced supplier exists in Firestore if catalog hasn't been seeded yet
      if (!hasCloudData && targetSup.source === 'baseline') {
        batch.set(doc(db, 'suppliers', targetSup.id), {
          ownerUid: user.uid,
          name: targetSup.name.slice(0, VALIDATION_LIMITS.NAME_MAX),
          branchCode: targetSup.branchCode.slice(0, VALIDATION_LIMITS.BRANCH_CODE_MAX),
          city: targetSup.city.slice(0, VALIDATION_LIMITS.CITY_MAX),
          suburb: targetSup.suburb.slice(0, VALIDATION_LIMITS.SUBURB_MAX),
          province: targetSup.province.slice(0, VALIDATION_LIMITS.PROVINCE_MAX),
          streetAddress: targetSup.streetAddress.slice(0, VALIDATION_LIMITS.STREET_ADDRESS_MAX),
          lat: targetSup.lat,
          lng: targetSup.lng,
          deliveryRadiusKm: targetSup.deliveryRadiusKm,
          deliveryFeeZAR: targetSup.deliveryFeeZAR,
          freeDeliveryThresholdZAR: targetSup.freeDeliveryThresholdZAR,
          sameDayDelivery: targetSup.sameDayDelivery,
          sabsCertified: targetSup.sabsCertified,
          rating: targetSup.rating,
          hours: targetSup.hours.slice(0, VALIDATION_LIMITS.HOURS_MAX),
          isActive: true,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      const verifiedPurchase = orders.some(
        (o) => o.customerUid === user.uid && o.supplierId === targetSup.id
      );

      const newReviewRef = doc(collection(db, 'reviews'));
      batch.set(newReviewRef, {
        authorUid: user.uid,
        authorName: cleanAuthor,
        supplierId: targetSup.id,
        supplierName: targetSup.name.slice(0, VALIDATION_LIMITS.NAME_MAX),
        city: targetSup.city.slice(0, VALIDATION_LIMITS.CITY_MAX),
        rating: Math.max(1, Math.min(5, Math.round(rating))),
        deliverySpeed,
        title: cleanTitle,
        comment: cleanComment,
        verifiedPurchase,
        isPublished: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      await batch.commit();
      setTitle('');
      setComment('');
      setRating(5);
      setSubmitMessage(`Review published for ${targetSup.name}. Thank you for helping South African buyers!`);
    } catch (err) {
      setSubmitError('Unable to publish review right now. Please try again.');
      handleFirestoreError(err, OperationType.WRITE, 'reviews');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteReview = async (review: ReviewRecord) => {
    if (!user || review.source === 'baseline') return;
    try {
      await deleteDoc(doc(db, 'reviews', review.id));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `reviews/${review.id}`);
    }
  };

  return (
    <section id="reviews" className="py-12 border-t border-slate-200 bg-white">
      <div className="max-w-7xl mx-auto px-6">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
          <div>
            <p className="text-xs font-medium text-amber-700 mb-1.5">
              Verified South African Buyer Feedback
            </p>
            <h2 className="text-2xl md:text-3xl font-bold text-slate-900 tracking-tight">
              Customer Experience &amp; Supplier Reviews
            </h2>
            <p className="text-sm text-slate-600 mt-1.5 max-w-2xl">
              Read real contractor and homeowner feedback on stock accuracy, ZAR trade pricing, and local delivery speed across NasaElectricalSA.com partner branches.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <select
              aria-label="Filter reviews by supplier branch"
              value={filterSupplierId}
              onChange={(e) => setFilterSupplierId(e.target.value)}
              className="bg-slate-50 border border-slate-200 rounded-md px-3 py-2 text-xs font-medium text-slate-800"
            >
              <option value="all">All SA Suppliers ({reviews.length})</option>
              {suppliers.map((sup) => (
                <option key={sup.id} value={sup.id}>
                  {sup.name} ({sup.city})
                </option>
              ))}
            </select>

            <select
              aria-label="Filter reviews by star rating"
              value={filterRating}
              onChange={(e) => setFilterRating(Number(e.target.value))}
              className="bg-slate-50 border border-slate-200 rounded-md px-3 py-2 text-xs font-medium text-slate-800"
            >
              <option value={0}>All Ratings</option>
              <option value={5}>5 Stars Only</option>
              <option value={4}>4 Stars Only</option>
              <option value={3}>3 Stars Only</option>
              <option value={2}>2 Stars Only</option>
              <option value={1}>1 Star Only</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left Column: Rating Breakdown + Review Feed */}
          <div className="lg:col-span-7 space-y-6">
            <div className="bg-slate-50 border border-slate-200 rounded-lg p-5 grid grid-cols-1 sm:grid-cols-12 gap-6 items-center">
              <div className="sm:col-span-4 sm:border-r sm:border-slate-200 sm:pr-4">
                <div className="font-mono tabular-nums text-4xl font-bold text-slate-900">
                  {stats.average.toFixed(1)}
                  <span className="text-base font-normal text-slate-500"> / 5.0</span>
                </div>
                <div className="flex items-center gap-1 mt-1.5" aria-label={`Average rating ${stats.average.toFixed(1)} out of 5`}>
                  {[1, 2, 3, 4, 5].map((star) => (
                    <Star
                      key={star}
                      className={`w-4 h-4 ${
                        star <= Math.round(stats.average)
                          ? 'fill-amber-500 text-amber-500'
                          : 'text-slate-300'
                      }`}
                    />
                  ))}
                </div>
                <p className="text-xs text-slate-600 mt-1.5 font-mono tabular-nums">
                  {stats.total} customer {stats.total === 1 ? 'review' : 'reviews'}
                </p>
              </div>

              <div className="sm:col-span-8 space-y-1.5">
                {stats.breakdown.map((row) => (
                  <div key={row.star} className="flex items-center gap-3 text-xs">
                    <span className="w-8 font-mono tabular-nums text-slate-700 font-medium">
                      {row.star} ★
                    </span>
                    <div className="flex-1 h-2 bg-slate-200 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-amber-500 rounded-full transition-all"
                        style={{ width: `${row.pct}%` }}
                      />
                    </div>
                    <span className="w-10 text-right font-mono tabular-nums text-slate-500">
                      {row.count}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {filteredReviews.length === 0 ? (
              <div className="border border-slate-200 rounded-lg p-8 text-center">
                <p className="text-sm font-medium text-slate-900">
                  No reviews match the selected supplier or star filter.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setFilterSupplierId('all');
                    setFilterRating(0);
                  }}
                  className="mt-3 px-4 py-1.5 text-xs font-medium bg-slate-900 text-white rounded-md hover:bg-slate-800"
                >
                  Show All Reviews
                </button>
              </div>
            ) : (
              <div className="divide-y divide-slate-200 border border-slate-200 rounded-lg bg-white">
                {filteredReviews.map((review) => {
                  const canDelete =
                    Boolean(user) &&
                    review.source !== 'baseline' &&
                    (review.authorUid === user?.uid || user?.email === ADMIN_EMAIL);

                  return (
                    <article key={review.id} className="p-5">
                      <div className="flex items-start justify-between gap-4">
                        <div>
                          <div className="flex items-center gap-2 flex-wrap">
                            <div className="flex items-center gap-0.5" aria-label={`${review.rating} out of 5 stars`}>
                              {[1, 2, 3, 4, 5].map((star) => (
                                <Star
                                  key={star}
                                  className={`w-3.5 h-3.5 ${
                                    star <= review.rating
                                      ? 'fill-amber-500 text-amber-500'
                                      : 'text-slate-300'
                                  }`}
                                />
                              ))}
                            </div>
                            <span className="text-xs font-mono text-slate-500">
                              {review.deliverySpeed} Delivery
                            </span>
                            {review.verifiedPurchase && (
                              <>
                                <span aria-hidden="true" className="text-slate-300">·</span>
                                <span className="text-xs font-medium text-emerald-700">
                                  Verified Order
                                </span>
                              </>
                            )}
                          </div>

                          <h3 className="mt-2 text-base font-semibold text-slate-900">
                            {review.title}
                          </h3>
                        </div>

                        {canDelete && (
                          <button
                            type="button"
                            onClick={() => void handleDeleteReview(review)}
                            aria-label={`Delete review ${review.title}`}
                            className="p-1.5 text-slate-400 hover:text-red-700 rounded"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>

                      <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                        {review.comment}
                      </p>

                      {/* Zero-Pill Metadata Footer */}
                      <div className="mt-3 pt-3 border-t border-slate-100 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500">
                        <span className="font-medium text-slate-800">{review.authorName}</span>
                        <span aria-hidden="true">·</span>
                        <span>{review.supplierName}</span>
                        <span aria-hidden="true">·</span>
                        <span>{review.city}</span>
                        {review.displayDate && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>{review.displayDate}</span>
                          </>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </div>

          {/* Right Column: Submit Customer Review Form */}
          <div className="lg:col-span-5 bg-slate-50 border border-slate-200 rounded-lg p-6">
            <div className="flex items-center gap-2 mb-1">
              <MessageSquarePlus className="w-4 h-4 text-amber-700" />
              <h3 className="text-base font-semibold text-slate-900">
                Share Your Experience
              </h3>
            </div>
            <p className="text-xs text-slate-600 mb-5">
              Rate a South African electrical supplier on stock accuracy, pricing, and delivery speed.
            </p>

            <form onSubmit={handleSubmitReview} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Supplier Branch Reviewed
                </label>
                <select
                  value={supplierId}
                  onChange={(e) => setSupplierId(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-md"
                >
                  {suppliers.map((sup) => (
                    <option key={sup.id} value={sup.id}>
                      {sup.name} — {sup.suburb}, {sup.city}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Overall Rating
                  </label>
                  <div className="flex items-center gap-1.5 py-1.5">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <button
                        key={star}
                        type="button"
                        onClick={() => setRating(star)}
                        aria-label={`Rate ${star} out of 5 stars`}
                        className="p-1 rounded hover:bg-white transition-colors"
                      >
                        <Star
                          className={`w-5 h-5 ${
                            star <= rating
                              ? 'fill-amber-500 text-amber-500'
                              : 'text-slate-300'
                          }`}
                        />
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Delivery / Pickup Experience
                  </label>
                  <select
                    value={deliverySpeed}
                    onChange={(e) => setDeliverySpeed(e.target.value as DeliverySpeedRating)}
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-md"
                  >
                    {DELIVERY_SPEEDS.map((speed) => (
                      <option key={speed} value={speed}>
                        {speed}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Your Name or Company
                </label>
                <input
                  type="text"
                  maxLength={VALIDATION_LIMITS.AUTHOR_NAME_MAX}
                  value={authorName}
                  onChange={(e) => setAuthorName(e.target.value)}
                  placeholder={user?.displayName || 'e.g. Sipho N. (SparkTech Contractors)'}
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-md"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Review Headline
                </label>
                <input
                  type="text"
                  required
                  minLength={3}
                  maxLength={VALIDATION_LIMITS.REVIEW_TITLE_MAX}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Fast same-day cable delivery in Sandton"
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-md"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Your Experience
                </label>
                <textarea
                  required
                  minLength={10}
                  maxLength={VALIDATION_LIMITS.REVIEW_COMMENT_MAX}
                  rows={4}
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  placeholder="Describe item availability, pricing value, SABS compliance, or delivery driver communication..."
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-md resize-y"
                />
              </div>

              {submitError && (
                <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded p-2.5">
                  {submitError}
                </p>
              )}
              {submitMessage && (
                <p className="text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 rounded p-2.5">
                  {submitMessage}
                </p>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-2.5 px-4 text-sm font-semibold bg-slate-900 text-white rounded-md hover:bg-slate-800 disabled:opacity-60 transition-colors"
              >
                {!user
                  ? 'Sign in with Google to Post Review'
                  : submitting
                  ? 'Publishing Review...'
                  : 'Submit Customer Review'}
              </button>
            </form>
          </div>
        </div>
      </div>
    </section>
  );
};
