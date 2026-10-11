import { useState } from 'react';

const categoryVisuals: Record<string, string> = {
  protein: '🥚', vegetable: '🥬', fruit: '🍊', carbohydrates: '🍚', pasta: '🍝', legume: '🫘', bakery: '🍞', dough: '🥟', dairy: '🧀', oil: '🫒', fat: '🥑', dressing: '🥫', seasoning: '🧂', sweet: '🍯', drink: '🫖', cooked: '🍲', leftover: '🍱', batch: '🥘', sauce: '🥣', dessert: '🍰', cookware: '🍳', appliance: '⚙️', utensil: '🥄', bakeware: '🥧', storage: '🫙', cleaning: '🧽', serving: '🍽️', baking: '🧁', recipe: '🍲', other: '🌿',
};

type FoodVisualProps = { value?: string; category?: string; kind?: string; className?: string };

export function FoodVisual({ value = '', category = '', kind = 'ingredient', className }: FoodVisualProps) {
  const [failedSource, setFailedSource] = useState('');
  const isImage = /^(https?:\/\/|\/|\.\/|\.\.\/)/i.test(value) || /\.(png|jpe?g|webp|gif|svg|avif)(\?.*)?$/i.test(value);
  const fallback = categoryVisuals[category] ?? (kind === 'tool' ? '🍳' : kind === 'supply' ? '🫙' : kind === 'prep' ? '🍲' : '🌿');
  return <span className={className} aria-hidden="true">{isImage && failedSource !== value ? <img src={value} alt="" loading="lazy" onError={() => setFailedSource(value)} style={{ width: '100%', height: '100%', objectFit: 'contain' }} /> : isImage ? fallback : value || fallback}</span>;
}
