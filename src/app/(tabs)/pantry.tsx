import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { Keyboard, Pressable, StyleSheet, View } from 'react-native';

import { HeaderIconButton } from '@/components/app-header';
import { AppText } from '@/components/app-text';
import { PrimaryButton, TextLink } from '@/components/button';
import { Chip, ChipRow } from '@/components/chip';
import { Page } from '@/components/page';
import { SegmentedControl } from '@/components/segmented-control';
import { TextField } from '@/components/text-field';
import { useToast } from '@/components/toast';
import { CATEGORY_ORDER } from '@/data/ingredients';
import { ingredientsFromRecipes } from '@/lib/meal-db';
import { useApp } from '@/store/app-store';
import { useRecipeCatalog } from '@/store/recipe-catalog';
import { Fonts, Radius } from '@/theme/tokens';
import { useTheme } from '@/theme/use-theme';
import type { Ingredient, PantryItem } from '@/types';

type Filter = 'all' | 'low' | 'produce' | 'dairy' | 'meat' | 'pantry';

const FILTERS: { key: Filter; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'low', label: 'Running low' },
  { key: 'produce', label: 'Produce' },
  { key: 'dairy', label: 'Dairy' },
  { key: 'meat', label: 'Meat & fish' },
  { key: 'pantry', label: 'Pantry' },
];

export default function PantryScreen() {
  const { colors } = useTheme();
  const router = useRouter();
  const { state, addPantryItems, removePantryItem, restorePantryItem, togglePantryStatus } = useApp();
  const { recipes } = useRecipeCatalog();
  const { showToast } = useToast();
  const ingredientCatalog = useMemo(() => ingredientsFromRecipes(recipes), [recipes]);

  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(state.pantry.length === 0);
  const [bulkMode, setBulkMode] = useState(state.pantry.length === 0);
  const [selected, setSelected] = useState<string[]>([]);
  const [filter, setFilter] = useState<Filter>('all');
  const [saving, setSaving] = useState(false);

  const pantryIds = new Set(state.pantry.map((item) => item.id));
  const lowCount = state.pantry.filter((item) => item.status === 'low').length;

  const normalizedQuery = query.trim().toLowerCase();
  const available = ingredientCatalog.filter((ingredient) => !pantryIds.has(ingredient.id));
  const starterItems = ['eggs', 'tomato', 'spinach', 'butter', 'pasta', 'rice', 'garlic', 'onion'];
  const suggestions = available
    .filter((ingredient) => !normalizedQuery || ingredient.name.toLowerCase().includes(normalizedQuery))
    .sort((a, b) => {
      const rank = (id: string) => starterItems.includes(id) ? starterItems.indexOf(id) : starterItems.length;
      return normalizedQuery ? 0 : rank(a.id) - rank(b.id);
    })
    .slice(0, bulkMode ? 8 : 4);

  const openDropdown = (bulk: boolean) => {
    setBulkMode(bulk);
    setOpen(true);
  };

  const addSelected = async () => {
    if (saving) return;
    if (!selected.length) {
      showToast('Tick at least one ingredient first');
      return;
    }
    const selectedIngredients = selected
      .map((id) => ingredientCatalog.find((ingredient) => ingredient.id === id))
      .filter((ingredient): ingredient is Ingredient => Boolean(ingredient));
    if (!selectedIngredients.length) {
      showToast('Those ingredients are no longer available');
      return;
    }
    setSaving(true);
    const added = await addPantryItems(selectedIngredients);
    setSaving(false);
    if (!added) return;
    showToast(`Added ${selectedIngredients.map(({ name }) => name).join(' and ')} to your pantry`);
    setSelected([]);
    setQuery('');
    setOpen(false);
    setBulkMode(false);
    Keyboard.dismiss();
  };

  const catalogOrder = new Map(ingredientCatalog.map((ingredient, index) => [ingredient.id, index]));
  const filteredPantry = state.pantry.filter((item) => {
    if (filter === 'all') return true;
    if (filter === 'low') return item.status === 'low';
    if (filter === 'produce') return item.category === 'Produce';
    if (filter === 'dairy') return item.category === 'Dairy & Eggs';
    if (filter === 'meat') return item.category === 'Meat & Fish';
    return item.category === 'Pantry';
  }).sort((a, b) => (catalogOrder.get(a.id) ?? 999) - (catalogOrder.get(b.id) ?? 999));

  const grouped = CATEGORY_ORDER.map((category) => ({
    category,
    items: filteredPantry.filter((item) => item.category === category),
  })).filter((group) => group.items.length > 0);

  const removeItem = async (item: PantryItem) => {
    if (!await removePantryItem(item)) return;
    showToast(`Removed ${item.name}`, {
      actionLabel: 'Undo',
      onAction: () => { void restorePantryItem(item); },
    });
  };

  const countLabel = `${state.pantry.length} item${state.pantry.length === 1 ? '' : 's'} · ${lowCount} running low`;

  return (
    <Page
      scroll
      title="Pantry"
      headerRight={
        <HeaderIconButton
          icon="add"
          label="Bulk add ingredients"
          onPress={() => openDropdown(true)}
        />
      }>
      <AppText variant="meta" color={colors.sub} style={{ marginTop: 2 }}>
        {countLabel}
      </AppText>
      {state.pantry.length > 0 && !open && (
        <PrimaryButton label="Find recipes" onPress={() => router.navigate('/cook-now')} style={{ marginTop: 12 }} />
      )}

      <View style={{ marginTop: 18 }}>
        <TextField
          icon="search"
          placeholder="Add an ingredient"
          value={query}
          onChangeText={(next) => {
            setQuery(next);
            if (next.length > 0) {
              setOpen(true);
              setBulkMode(false);
            }
          }}
          onFocus={() => openDropdown(bulkMode)}
          autoCapitalize="none"
          autoCorrect={false}
          returnKeyType="search"
          right={
            open ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Close suggestions"
                hitSlop={8}
                onPress={() => {
                  setOpen(false);
                  setBulkMode(false);
                  setQuery('');
                  Keyboard.dismiss();
                }}>
                <Ionicons name="close" size={18} color={colors.sub} />
              </Pressable>
            ) : undefined
          }
        />
      </View>

      {open && (
        <View
          style={[
            styles.dropdown,
            { borderColor: colors.line, backgroundColor: colors.surface },
          ]}>
          <AppText variant="small" color={colors.sub} style={{ marginBottom: 2 }}>
            {normalizedQuery ? `Matches for “${query.trim()}”` : 'Suggested additions'}
          </AppText>

          {suggestions.map((ingredient) => {
            const checked = selected.includes(ingredient.id);
            return (
              <Pressable
                key={ingredient.id}
                accessibilityRole="checkbox"
                accessibilityState={{ checked }}
                onPress={() =>
                  setSelected((prev) =>
                    prev.includes(ingredient.id)
                      ? prev.filter((id) => id !== ingredient.id)
                      : [...prev, ingredient.id],
                  )
                }
                style={({ pressed }) => [
                  styles.suggestion,
                  { borderBottomColor: colors.line, opacity: pressed ? 0.7 : 1 },
                ]}>
                <View
                  style={{
                    width: 18,
                    height: 18,
                    borderRadius: 4,
                    borderWidth: checked ? 0 : 1.5,
                    borderColor: colors.sub,
                    backgroundColor: checked ? colors.primary : 'transparent',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}>
                  {checked && <Ionicons name="checkmark" size={13} color={colors.onPrimary} />}
                </View>
                <AppText variant="body">{ingredient.name}</AppText>
                <AppText variant="small" color={colors.sub} style={{ marginLeft: 'auto' }}>
                  {ingredient.category}
                </AppText>
              </Pressable>
            );
          })}

          {suggestions.length === 0 && (
            <AppText variant="meta" color={colors.sub} style={{ paddingVertical: 10 }}>
              {normalizedQuery
                ? 'Nothing in the catalog matches that. Try another name.'
                : 'Everything in the catalog is already in your pantry.'}
            </AppText>
          )}

          <Pressable
            accessibilityRole="button"
            disabled={selected.length === 0 || saving}
            onPress={addSelected}
            style={({ pressed }) => ({
              marginTop: 10,
              height: 48,
              borderRadius: Radius.md,
              backgroundColor: selected.length ? colors.primary : colors.placeholder,
              alignItems: 'center',
              justifyContent: 'center',
              opacity: pressed ? 0.8 : 1,
            })}>
            <AppText
              variant="label"
              style={{
                fontFamily: Fonts.semibold,
                fontSize: 13,
                color: selected.length ? colors.onPrimary : colors.sub,
              }}>
              {selected.length
                ? `Add ${selected.length} item${selected.length === 1 ? '' : 's'}`
                : 'Select items to add'}
            </AppText>
          </Pressable>
        </View>
      )}

      <View style={{ marginTop: 16 }}>
        <ChipRow>
          {FILTERS.map((option) => (
            <Chip
              key={option.key}
              label={option.label}
              selected={filter === option.key}
              onPress={() => setFilter(option.key)}
            />
          ))}
        </ChipRow>
      </View>

      <View style={{ marginTop: 18 }}>
        {grouped.map((group) => (
          <View key={group.category} style={{ marginBottom: 8 }}>
            <AppText
              variant="small"
              color={colors.sub}
              style={styles.categoryHeader}>
              {group.category.toUpperCase()}
            </AppText>
            {group.items.map((item) => (
              <PantryRow
                key={item.id}
                item={item}
                onToggle={() => togglePantryStatus(item)}
                onRemove={() => removeItem(item)}
              />
            ))}
          </View>
        ))}

        {grouped.length === 0 && (
          <View style={{ paddingVertical: 28, alignItems: 'center', gap: 6 }}>
            <AppText variant="item">Nothing here yet.</AppText>
            <TextLink label={state.pantry.length ? 'Show all items' : 'Add ingredients'}
              onPress={() => state.pantry.length ? setFilter('all') : openDropdown(true)} />
          </View>
        )}
      </View>
    </Page>
  );
}

function PantryRow({
  item,
  onToggle,
  onRemove,
}: {
  item: PantryItem;
  onToggle: () => void;
  onRemove: () => void;
}) {
  const { colors } = useTheme();
  const low = item.status === 'low';

  return (
    <View style={[styles.row, { borderBottomColor: colors.line }]}>
      <AppText variant="body" style={{ flex: 1 }}>
        {item.name}
      </AppText>

      <View style={{ width: 132 }}>
        <SegmentedControl
          size="sm"
          accessibilityLabelPrefix={item.name}
          options={[
            { label: 'Have', value: 'have' },
            { label: 'Low', value: 'low' },
          ]}
          value={low ? 'low' : 'have'}
          onChange={(next) => {
            if (next !== item.status) onToggle();
          }}
        />
      </View>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Remove ${item.name}`}
        onPress={onRemove}
        style={({ pressed }) => [styles.remove, { opacity: pressed ? 0.6 : 1 }]}>
        <View
          style={{
            width: 22,
            height: 22,
            borderRadius: 11,
            borderWidth: 1.5,
            borderColor: colors.sub,
            alignItems: 'center',
            justifyContent: 'center',
          }}>
          <Ionicons name="remove" size={13} color={colors.sub} />
        </View>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  dropdown: {
    marginTop: 8,
    borderWidth: 1,
    borderRadius: Radius.lg,
    padding: 12,
  },
  suggestion: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  categoryHeader: {
    fontFamily: Fonts.semibold,
    letterSpacing: 0.6,
    paddingVertical: 10,
  },
  row: {
    minHeight: 58,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  remove: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: -10,
  },
});
