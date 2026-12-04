import { ChevronRight, LocateFixed, Search } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { FlatList, useWindowDimensions } from 'react-native';

import { Box } from '@/components/gluestack/box';
import { Input, InputField, InputIcon, InputSlot } from '@/components/gluestack/input';
import { Pressable } from '@/components/gluestack/pressable';
import { usePlaces } from '@/hooks/queries';
import { ar } from '@/i18n/ar';
import type { CityRef, Governorate } from '@/lib/api';
import { searchable } from '@/lib/format';

import { Button, ErrorState, IconButton, Row, Sheet, Skeleton, Stack, Text } from './ui';

interface Props {
  visible: boolean;
  onClose: () => void;
  onPick: (city: CityRef, governorate: Governorate) => void;
  /** start on this governorate's cities */
  governorateId?: number | null;
  /** stop after the governorate (the shop form has a field for each) */
  onPickGovernorate?: (g: Governorate) => void;
  onUseLocation?: () => void;
}

/** Bottom sheet: governorate first, then its city. Mounted fresh each time it opens. */
export function PlacePicker(props: Props) {
  return (
    <Sheet visible={props.visible} onClose={props.onClose}>
      {props.visible && <PickerBody {...props} />}
    </Sheet>
  );
}

function PickerBody({ onClose, onPick, governorateId, onPickGovernorate, onUseLocation }: Props) {
  const { height } = useWindowDimensions();
  const places = usePlaces();
  const [govId, setGovId] = useState<number | null>(governorateId ?? null);
  const [q, setQ] = useState('');
  const gov = places.data?.find((g) => g.id === govId) ?? null;

  const rows = useMemo(() => {
    const all: { id: number; nameAr: string; nameEn: string }[] = gov ? gov.cities : (places.data ?? []);
    const term = searchable(q);
    return term ? all.filter((r) => searchable(`${r.nameAr} ${r.nameEn}`).includes(term)) : all;
  }, [gov, places.data, q]);

  const choose = (id: number) => {
    if (gov) {
      const city = gov.cities.find((c) => c.id === id);
      if (city) onPick(city, gov);
      onClose();
      return;
    }
    const picked = places.data?.find((g) => g.id === id);
    if (!picked) return;
    if (onPickGovernorate) {
      onPickGovernorate(picked);
      onClose();
    } else {
      setGovId(id);
      setQ('');
    }
  };

  return (
    <Stack className="w-full gap-3">
      <Row className="gap-2">
        {gov && !governorateId && (
          <IconButton
            icon={ChevronRight}
            label={ar.place.backToGovernorates}
            onPress={() => {
              setGovId(null);
              setQ('');
            }}
          />
        )}
        <Text variant="heading" className="flex-1">
          {gov ? ar.place.cityOf(gov.nameAr) : ar.place.pickGovernorate}
        </Text>
      </Row>
      {onUseLocation && !gov && (
        <Button
          label={ar.place.useLocation}
          icon={LocateFixed}
          variant="secondary"
          size="md"
          onPress={() => {
            onUseLocation();
            onClose();
          }}
        />
      )}
      <Input>
        <InputSlot className="ps-4">
          <InputIcon as={Search} className="text-subtle-foreground" />
        </InputSlot>
        <InputField value={q} onChangeText={setQ} placeholder={ar.place.search} accessibilityLabel={ar.place.search} />
      </Input>
      <Box style={{ height: height * 0.42 }}>
        {places.isPending ? (
          <Stack className="gap-2">
            {[0, 1, 2, 3].map((i) => (
              <Skeleton key={i} height={44} />
            ))}
          </Stack>
        ) : places.isError ? (
          <ErrorState error={places.error} onRetry={() => places.refetch()} />
        ) : (
          <FlatList
            data={rows}
            keyExtractor={(r) => String(r.id)}
            keyboardShouldPersistTaps="handled"
            ListEmptyComponent={
              <Text tone="textMuted" align="center" className="pt-6">
                {ar.place.noMatch}
              </Text>
            }
            renderItem={({ item }) => (
              <Pressable
                accessibilityRole="button"
                onPress={() => choose(item.id)}
                className="min-h-12 justify-center border-b border-border">
                <Text variant="bodyStrong">{item.nameAr}</Text>
              </Pressable>
            )}
          />
        )}
      </Box>
    </Stack>
  );
}
