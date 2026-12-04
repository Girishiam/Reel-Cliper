import React, { useEffect, useState } from 'react';

export function Num({ value, onChange, ...rest }) {
  const [s, setS] = useState(String(value));
  useEffect(() => {
    if (parseFloat(s) !== value) setS(String(value));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);
  return (
    <input
      type="number"
      inputMode="decimal"
      value={s}
      onChange={(e) => {
        setS(e.target.value);
        const n = parseFloat(e.target.value);
        if (!Number.isNaN(n)) onChange(n);
      }}
      {...rest}
    />
  );
}

export function Field({ label, children, className }) {
  return (
    <div className={className}>
      <label>{label}</label>
      {children}
    </div>
  );
}
