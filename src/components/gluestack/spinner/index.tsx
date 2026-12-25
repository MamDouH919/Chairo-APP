'use client';
import { ActivityIndicator } from 'react-native';
import React from 'react';
import { tva } from '@gluestack-ui/utils/nativewind-utils';
import { withUniwind } from 'uniwind';

const StyledActivityIndicator = withUniwind(ActivityIndicator);
const spinnerStyle = tva({});

const Spinner = React.forwardRef<
  React.ComponentRef<typeof ActivityIndicator>,
  React.ComponentProps<typeof ActivityIndicator>
>(function Spinner({ className, focusable = false, 'aria-label': ariaLabel = 'loading', ...props }, ref) {
  return (
    <StyledActivityIndicator
      ref={ref}
      focusable={focusable}
      aria-label={ariaLabel}
      // color stays in props: an explicit `color={undefined}` would override the `accent-*` class
      {...props}
      className={spinnerStyle({ class: className })}
    />
  );
});

Spinner.displayName = 'Spinner';

export { Spinner };
