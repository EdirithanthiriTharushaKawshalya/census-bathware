import { useId } from "react";

export function QuantityControl({
  item,
  value,
  min,
  max,
  onChange,
}: {
  item: string;
  value: number;
  min: number;
  max: number;
  onChange: (value: number) => void;
}) {
  const id = useId();
  return (
    <div className="quantity-control">
      <label htmlFor={id}>Quantity</label>
      <div className="quantity-stepper">
        <button
          type="button"
          aria-label={`Decrease quantity for ${item}`}
          disabled={value <= min}
          onClick={() => onChange(value - 1)}
        >
          −
        </button>
        <input
          id={id}
          type="number"
          inputMode="numeric"
          aria-label={`Quantity for ${item}`}
          min={min}
          max={max}
          step={1}
          value={value}
          onChange={(event) => {
            const next = event.target.valueAsNumber;
            if (Number.isInteger(next) && next >= min && next <= max)
              onChange(next);
          }}
        />
        <button
          type="button"
          aria-label={`Increase quantity for ${item}`}
          disabled={value >= max}
          onClick={() => onChange(value + 1)}
        >
          +
        </button>
      </div>
    </div>
  );
}
