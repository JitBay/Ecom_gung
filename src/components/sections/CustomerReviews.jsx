import JudgeMeReviews from '../reviews/JudgeMeReviews.jsx';

/**
 * CustomerReviews now renders ONLY the real Judge.me widget (no hardcoded reviews or fake ratings).
 */
export default function CustomerReviews({ handle = 'vela-sculpt-sans-manches', productTitle = 'Vela Sculpt™' }) {
  return <JudgeMeReviews handle={handle} productTitle={productTitle} />;
}
