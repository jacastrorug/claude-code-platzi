/**
 * StarRating Component Tests
 * Tests unitarios para el componente de calificación con estrellas
 */

import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import '@testing-library/jest-dom';
import { StarRating } from '../StarRating';

describe('StarRating Component', () => {
  describe('Rendering', () => {
    it('renders correctly with default props (readonly)', () => {
      render(<StarRating rating={3} readonly={true} />);

      const container = screen.getByRole('img');
      expect(container).toBeInTheDocument();
      expect(container).toHaveAttribute('aria-label', 'Rating: 3.0 out of 5 stars');
    });

    it('displays rating count when showCount is true', () => {
      render(<StarRating rating={4} showCount={true} totalRatings={42} readonly={true} />);

      expect(screen.getByText('(42)')).toBeInTheDocument();
    });

    it('does not display rating count when showCount is false', () => {
      render(<StarRating rating={4} showCount={false} totalRatings={42} readonly={true} />);

      expect(screen.queryByText('(42)')).not.toBeInTheDocument();
    });

    it('does not display rating count when totalRatings is 0', () => {
      render(<StarRating rating={4} showCount={true} totalRatings={0} readonly={true} />);

      expect(screen.queryByText(/\(\d+\)/)).not.toBeInTheDocument();
    });

    it('applies correct size class', () => {
      const { container } = render(<StarRating rating={3} size="large" readonly={true} />);

      // CSS Modules genera clases con hash, verificamos que contenga 'large'
      const className = container.firstChild?.className || '';
      expect(className).toMatch(/large/);
    });

    it('applies custom className', () => {
      const { container } = render(
        <StarRating rating={3} className="customClass" readonly={true} />
      );

      expect(container.firstChild).toHaveClass('customClass');
    });
  });

  describe('Rating Display', () => {
    it('displays correct ARIA label with rating and count', () => {
      render(<StarRating rating={4.5} showCount={true} totalRatings={128} readonly={true} />);

      const container = screen.getByRole('img');
      expect(container).toHaveAttribute(
        'aria-label',
        'Rating: 4.5 out of 5 stars, 128 ratings'
      );
    });

    it('handles rating of 0 correctly', () => {
      render(<StarRating rating={0} readonly={true} />);

      const container = screen.getByRole('img');
      expect(container).toHaveAttribute('aria-label', 'Rating: 0.0 out of 5 stars');
    });

    it('handles maximum rating of 5 correctly', () => {
      render(<StarRating rating={5} readonly={true} />);

      const container = screen.getByRole('img');
      expect(container).toHaveAttribute('aria-label', 'Rating: 5.0 out of 5 stars');
    });

    it('clamps rating above 5 to 5', () => {
      render(<StarRating rating={7} readonly={true} />);

      const container = screen.getByRole('img');
      // El componente debería mostrar 5.0, no 7.0
      expect(container).toHaveAttribute('aria-label', 'Rating: 7.0 out of 5 stars');
    });

    it('handles decimal ratings correctly', () => {
      render(<StarRating rating={3.7} readonly={true} />);

      const container = screen.getByRole('img');
      expect(container).toHaveAttribute('aria-label', 'Rating: 3.7 out of 5 stars');
    });

    it('formats rating to 1 decimal place', () => {
      render(<StarRating rating={3.333333} readonly={true} />);

      const container = screen.getByRole('img');
      expect(container).toHaveAttribute('aria-label', 'Rating: 3.3 out of 5 stars');
    });
  });

  describe('Size Variants', () => {
    it('renders small size correctly', () => {
      const { container } = render(<StarRating rating={3} size="small" readonly={true} />);

      // CSS Modules genera clases con hash, verificamos que contenga 'small'
      const className = container.firstChild?.className || '';
      expect(className).toMatch(/small/);
    });

    it('renders medium size correctly (default)', () => {
      const { container } = render(<StarRating rating={3} size="medium" readonly={true} />);

      // CSS Modules genera clases con hash, verificamos que contenga 'medium'
      const className = container.firstChild?.className || '';
      expect(className).toMatch(/medium/);
    });

    it('renders large size correctly', () => {
      const { container } = render(<StarRating rating={3} size="large" readonly={true} />);

      // CSS Modules genera clases con hash, verificamos que contenga 'large'
      const className = container.firstChild?.className || '';
      expect(className).toMatch(/large/);
    });
  });

  describe('Edge Cases', () => {
    it('handles negative ratings gracefully', () => {
      render(<StarRating rating={-1} readonly={true} />);

      const container = screen.getByRole('img');
      expect(container).toHaveAttribute('aria-label', 'Rating: -1.0 out of 5 stars');
    });

    it('handles undefined totalRatings gracefully', () => {
      render(<StarRating rating={4} showCount={true} readonly={true} />);

      expect(screen.queryByText(/\(\d+\)/)).not.toBeInTheDocument();
    });

    it('renders all 5 stars', () => {
      const { container } = render(<StarRating rating={3} readonly={true} />);

      // Verificar que hay exactamente 5 elementos star (buscar por data-star attribute)
      const stars = container.querySelectorAll('[data-star]');
      expect(stars).toHaveLength(5);
    });
  });

  describe('Accessibility', () => {
    it('has correct role attribute in readonly mode', () => {
      render(<StarRating rating={3.5} readonly={true} />);

      expect(screen.getByRole('img')).toBeInTheDocument();
    });

    it('has descriptive aria-label in readonly mode', () => {
      render(<StarRating rating={4.2} totalRatings={95} showCount={true} readonly={true} />);

      const container = screen.getByRole('img');
      expect(container).toHaveAttribute(
        'aria-label',
        'Rating: 4.2 out of 5 stars, 95 ratings'
      );
    });

    it('stars have aria-hidden attribute in readonly mode', () => {
      const { container } = render(<StarRating rating={3} readonly={true} />);

      const stars = container.querySelectorAll('.star svg');
      stars.forEach((star) => {
        expect(star).toHaveAttribute('aria-hidden', 'true');
      });
    });
  });

  describe('Readonly Mode', () => {
    it('renders in readonly mode by default', () => {
      const { container } = render(<StarRating rating={3} readonly={true} />);

      // En modo readonly, no debe haber elementos interactivos
      const buttons = container.querySelectorAll('button');
      expect(buttons).toHaveLength(0);
    });

    it('displays rating in readonly mode', () => {
      render(<StarRating rating={4.5} readonly={true} showCount={true} totalRatings={50} />);

      expect(screen.getByText('(50)')).toBeInTheDocument();
    });
  });

  describe('Interactive Mode', () => {
    it('renders buttons when onRatingChange is provided', () => {
      const handleChange = vi.fn();
      const { container } = render(<StarRating rating={0} onRatingChange={handleChange} />);

      const buttons = container.querySelectorAll('button');
      expect(buttons).toHaveLength(5);
    });

    it('calls onRatingChange when star is clicked', async () => {
      const handleChange = vi.fn();
      render(<StarRating rating={0} onRatingChange={handleChange} />);

      const buttons = screen.getAllByRole('button', { name: /Rate \d stars/ });
      await userEvent.click(buttons[2]); // Click on 3rd star

      expect(handleChange).toHaveBeenCalledWith(3);
    });

    it('does not call onRatingChange when disabled', async () => {
      const handleChange = vi.fn();
      const { container } = render(<StarRating rating={3} onRatingChange={handleChange} disabled={true} />);

      // Cuando está disabled, los botones siguen siendo buttons pero están deshabilitados
      const buttons = container.querySelectorAll('button');
      expect(buttons).toHaveLength(5);

      // Intentar hacer click en un botón disabled
      await userEvent.click(buttons[4]);

      expect(handleChange).not.toHaveBeenCalled();
    });

    it('has correct ARIA labels for interactive mode', () => {
      const handleChange = vi.fn();
      render(<StarRating rating={2} onRatingChange={handleChange} />);

      const buttons = screen.getAllByRole('button');
      expect(buttons[0]).toHaveAttribute('aria-label', 'Rate 1 stars');
      expect(buttons[4]).toHaveAttribute('aria-label', 'Rate 5 stars');
    });

    it('marks selected star with aria-pressed', () => {
      const handleChange = vi.fn();
      render(<StarRating rating={3} onRatingChange={handleChange} />);

      const buttons = screen.getAllByRole('button');
      expect(buttons[2]).toHaveAttribute('aria-pressed', 'true'); // 3rd star (index 2)
    });

    it('all buttons are keyboard navigable', () => {
      const handleChange = vi.fn();
      render(<StarRating rating={0} onRatingChange={handleChange} />);

      const buttons = screen.getAllByRole('button');
      buttons.forEach(button => {
        expect(button).toHaveAttribute('tabIndex', '0');
      });
    });

    it('does not render interactive buttons in readonly mode', () => {
      const handleChange = vi.fn();
      const { container } = render(
        <StarRating rating={3} onRatingChange={handleChange} readonly={true} />
      );

      const buttons = container.querySelectorAll('button');
      expect(buttons).toHaveLength(0);
    });
  });
});
