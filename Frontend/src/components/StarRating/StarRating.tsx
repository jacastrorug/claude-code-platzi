'use client';

/**
 * StarRating Component
 * Componente de calificación con estrellas (modo readonly e interactivo)
 */

import { useState } from 'react';
import styles from './StarRating.module.scss';

interface StarRatingProps {
  rating: number; // 0-5, puede ser decimal
  onRatingChange?: (rating: number) => void; // Callback para cambios
  totalRatings?: number; // Número total de ratings
  showCount?: boolean; // Mostrar contador de ratings
  size?: 'small' | 'medium' | 'large'; // Tamaño visual
  readonly?: boolean; // Modo solo lectura
  disabled?: boolean; // Deshabilitar interacción
  className?: string; // Clase CSS adicional
}

/**
 * Sub-componente: Icono de estrella con diferentes estados de relleno
 */
interface StarIconProps {
  fillState: 'empty' | 'half' | 'full';
}

const StarIcon = ({ fillState }: StarIconProps) => {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <defs>
        {/* Gradient para media estrella */}
        <linearGradient id="halfStarGradient">
          <stop offset="50%" stopColor="currentColor" />
          <stop offset="50%" stopColor="transparent" />
        </linearGradient>
      </defs>
      <path
        d="M12 2L15.09 8.26L22 9.27L17 14.14L18.18 21.02L12 17.77L5.82 21.02L7 14.14L2 9.27L8.91 8.26L12 2Z"
        fill={
          fillState === 'full'
            ? 'currentColor'
            : fillState === 'half'
            ? 'url(#halfStarGradient)'
            : 'none'
        }
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
};

/**
 * Componente principal: StarRating
 */
export const StarRating = ({
  rating,
  onRatingChange,
  totalRatings = 0,
  showCount = false,
  size = 'medium',
  readonly = false,
  disabled = false,
  className = '',
}: StarRatingProps) => {
  // Estados para modo interactivo
  const [hoverRating, setHoverRating] = useState<number>(0);
  const [isSubmitting] = useState<boolean>(false);

  // Determinar si el componente debe renderizar botones (modo interactivo)
  const shouldRenderButtons = !readonly && !!onRatingChange;

  // Determinar si los botones están habilitados
  const isInteractionEnabled = !disabled && !isSubmitting;

  /**
   * Determina el estado de relleno de cada estrella
   */
  const getStarFillState = (starIndex: number): 'empty' | 'half' | 'full' => {
    const currentRating = Math.max(0, Math.min(5, hoverRating || rating)); // Clamp 0-5

    if (currentRating >= starIndex) return 'full';
    if (currentRating >= starIndex - 0.5) return 'half';
    return 'empty';
  };

  /**
   * Event Handlers
   */
  const handleMouseEnter = (star: number) => {
    if (!isInteractionEnabled) return;
    setHoverRating(star);
  };

  const handleMouseLeave = () => {
    if (!isInteractionEnabled) return;
    setHoverRating(0);
  };

  const handleClick = (star: number) => {
    if (!isInteractionEnabled || !onRatingChange) return;
    onRatingChange(star);
  };

  const handleKeyDown = (event: React.KeyboardEvent, star: number) => {
    if (!isInteractionEnabled || !onRatingChange) return;

    switch (event.key) {
      case 'Enter':
      case ' ':
        event.preventDefault();
        onRatingChange(star);
        break;
      case 'ArrowRight':
        event.preventDefault();
        if (star < 5) {
          const nextButton = document.querySelector(
            `[data-star="${star + 1}"]`
          ) as HTMLButtonElement;
          nextButton?.focus();
        }
        break;
      case 'ArrowLeft':
        event.preventDefault();
        if (star > 1) {
          const prevButton = document.querySelector(
            `[data-star="${star - 1}"]`
          ) as HTMLButtonElement;
          prevButton?.focus();
        }
        break;
      case 'Escape':
        event.preventDefault();
        setHoverRating(0);
        break;
    }
  };

  // Formatear el rating para mostrar (1 decimal)
  const formattedRating = rating.toFixed(1);

  // Componente de estrella (span o button según el modo)
  const StarElement = shouldRenderButtons ? 'button' : 'span';

  return (
    <div
      className={`${styles.starRating} ${styles[size]} ${className}`}
      role={readonly ? 'img' : 'group'}
      aria-label={
        readonly
          ? `Rating: ${formattedRating} out of 5 stars${
              showCount && totalRatings > 0 ? `, ${totalRatings} ratings` : ''
            }`
          : `Rate this course: currently ${formattedRating} out of 5 stars`
      }
    >
      <div className={styles.stars}>
        {[1, 2, 3, 4, 5].map((star) => (
          <StarElement
            key={star}
            type={shouldRenderButtons ? 'button' : undefined}
            data-star={star}
            className={`${styles.star} ${styles[getStarFillState(star)]} ${
              shouldRenderButtons ? styles.interactive : ''
            }`}
            onClick={shouldRenderButtons ? () => handleClick(star) : undefined}
            onMouseEnter={shouldRenderButtons ? () => handleMouseEnter(star) : undefined}
            onMouseLeave={shouldRenderButtons ? handleMouseLeave : undefined}
            onKeyDown={shouldRenderButtons ? (e) => handleKeyDown(e, star) : undefined}
            disabled={shouldRenderButtons ? disabled || isSubmitting : undefined}
            aria-label={shouldRenderButtons ? `Rate ${star} stars` : undefined}
            aria-pressed={shouldRenderButtons && rating === star ? true : undefined}
            tabIndex={shouldRenderButtons ? 0 : -1}
            aria-hidden={readonly ? 'true' : undefined}
          >
            <StarIcon fillState={getStarFillState(star)} />
          </StarElement>
        ))}
      </div>

      {/* Contador de ratings (opcional) */}
      {showCount && totalRatings > 0 && (
        <span className={styles.count} aria-label={`${totalRatings} ratings`}>
          ({totalRatings})
        </span>
      )}
    </div>
  );
};
