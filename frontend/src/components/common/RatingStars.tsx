import './RatingStars.css';

type RatingStarsProps = { rating: number; className?: string };

const RatingStars = ({ rating, className = '' }: RatingStarsProps) => (
  <span className={`rating-stars-display ${className}`.trim()} aria-label={`${Number(rating)} out of 5 stars`}>
    {Array.from({ length: 5 }, (_, index) => {
      const fill = Math.max(0, Math.min(1, Number(rating) - index)) * 100;
      return <span className="review-rating-star" key={index} aria-hidden="true"><span className="review-rating-star-empty">★</span><span className="review-rating-star-fill" style={{ width: `${fill}%` }}>★</span></span>;
    })}
  </span>
);

export default RatingStars;
