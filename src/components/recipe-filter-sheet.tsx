import { Ionicons } from '@expo/vector-icons';
import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { DIETARY, EQUIPMENT, type RecipeFilters } from '@/lib/kitchen';
import { Radius } from '@/theme/tokens';
import { useTheme } from '@/theme/use-theme';

import { AppText } from './app-text';
import { PrimaryButton, TextLink } from './button';
import { Chip, ChipRow } from './chip';

const TIMES = ['Any', '15 min', '30 min', '45 min', '60+'];
const DIFFICULTIES = ['Any', 'Easy', 'Medium'] as const;
const READINESS = [
  { label: 'Any', value: 'Any' },
  { label: 'Ready to cook', value: 'Ready' },
  { label: 'Have everything', value: 'Have everything' },
] as const;

type RecipeFilterSheetProps = {
  visible: boolean;
  filters: RecipeFilters;
  onChange: (filters: RecipeFilters) => void;
  onReset: () => void;
  onClose: () => void;
};

export function RecipeFilterSheet({
  visible,
  filters,
  onChange,
  onReset,
  onClose,
}: RecipeFilterSheetProps) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();

  const toggleDietary = (label: string) => {
    if (label === 'None') {
      onChange({ ...filters, dietary: [] });
      return;
    }
    const dietary = filters.dietary.includes(label)
      ? filters.dietary.filter((item) => item !== label)
      : [...filters.dietary, label];
    onChange({ ...filters, dietary });
  };

  const toggleEquipment = (id: string) => {
    if (filters.equipment === undefined) {
      onChange({ ...filters, equipment: [id] });
      return;
    }
    const equipment = filters.equipment.includes(id)
      ? filters.equipment.filter((item) => item !== id)
      : [...filters.equipment, id];
    onChange({ ...filters, equipment });
  };

  return (
    <Modal
      transparent
      visible={visible}
      animationType="slide"
      statusBarTranslucent
      onRequestClose={onClose}>
      <View style={styles.fill}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Close filters"
          onPress={onClose}
          style={[StyleSheet.absoluteFill, { backgroundColor: colors.scrim }]}
        />

        <View
          style={[
            styles.sheet,
            {
              backgroundColor: colors.bg,
              paddingBottom: Math.max(insets.bottom, 16),
            },
          ]}>
          <View style={styles.header}>
            <AppText variant="section">Filters</AppText>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Close filters"
              hitSlop={8}
              onPress={onClose}
              style={({ pressed }) => [styles.close, { opacity: pressed ? 0.6 : 1 }]}>
              <Ionicons name="close" size={22} color={colors.sub} />
            </Pressable>
          </View>

          <ScrollView
            bounces={false}
            showsVerticalScrollIndicator={false}
            style={{ flexShrink: 1 }}
            contentContainerStyle={styles.content}>
            <View style={styles.section}>
              <AppText variant="section">Time</AppText>
              <ChipRow>
                {TIMES.map((time) => (
                  <Chip
                    key={time}
                    label={time === 'Any' ? 'Any time' : time}
                    selected={filters.time === time}
                    onPress={() => onChange({ ...filters, time })}
                  />
                ))}
              </ChipRow>
            </View>

            <View style={styles.section}>
              <AppText variant="section">Equipment</AppText>
              <ChipRow>
                <Chip
                  label="Any equipment"
                  selected={filters.equipment === undefined}
                  onPress={() => onChange({ ...filters, equipment: undefined })}
                />
                <Chip
                  label="No cooking equipment"
                  selected={filters.equipment?.length === 0}
                  onPress={() => onChange({ ...filters, equipment: [] })}
                />
                {EQUIPMENT.map(({ id, label }) => (
                  <Chip
                    key={id}
                    label={label}
                    selected={filters.equipment?.includes(id) ?? false}
                    onPress={() => toggleEquipment(id)}
                  />
                ))}
              </ChipRow>
            </View>

            <View style={styles.section}>
              <AppText variant="section">Dietary</AppText>
              <ChipRow>
                <Chip
                  label="None"
                  selected={filters.dietary.length === 0}
                  onPress={() => toggleDietary('None')}
                />
                {DIETARY.filter((label) => label !== 'None').map((label) => (
                  <Chip
                    key={label}
                    label={label}
                    selected={filters.dietary.includes(label)}
                    onPress={() => toggleDietary(label)}
                  />
                ))}
              </ChipRow>
            </View>

            <View style={styles.section}>
              <AppText variant="section">Difficulty</AppText>
              <ChipRow>
                {DIFFICULTIES.map((difficulty) => (
                  <Chip
                    key={difficulty}
                    label={difficulty === 'Any' ? 'Any difficulty' : difficulty}
                    selected={filters.difficulty === difficulty}
                    onPress={() => onChange({ ...filters, difficulty })}
                  />
                ))}
              </ChipRow>
            </View>

            <View style={styles.section}>
              <AppText variant="section">Pantry match</AppText>
              <ChipRow>
                {READINESS.map(({ label, value }) => (
                  <Chip
                    key={value}
                    label={label}
                    selected={filters.readiness === value}
                    onPress={() => onChange({ ...filters, readiness: value })}
                  />
                ))}
              </ChipRow>
            </View>

            <View style={styles.section}>
              <AppText variant="section">Show</AppText>
              <ChipRow>
                <Chip
                  label="One pan only"
                  selected={filters.onePan}
                  onPress={() => onChange({ ...filters, onePan: !filters.onePan })}
                />
                <Chip
                  label="Uses low ingredients"
                  selected={filters.useLowIngredients}
                  onPress={() =>
                    onChange({ ...filters, useLowIngredients: !filters.useLowIngredients })
                  }
                />
                <Chip
                  label="New to me"
                  selected={filters.newToMe}
                  onPress={() => onChange({ ...filters, newToMe: !filters.newToMe })}
                />
              </ChipRow>
            </View>
          </ScrollView>

          <View style={[styles.footer, { borderTopColor: colors.line }]}>
            <TextLink
              label="Reset to my preferences"
              onPress={onReset}
              style={{ alignSelf: 'center' }}
            />
            <PrimaryButton label="Show recipes" onPress={onClose} />
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, justifyContent: 'flex-end' },
  sheet: {
    width: '100%',
    maxHeight: '90%',
    borderTopLeftRadius: Radius.sheet,
    borderTopRightRadius: Radius.sheet,
    paddingTop: 8,
    paddingHorizontal: 20,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 8,
  },
  close: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  content: { gap: 18, paddingBottom: 8 },
  section: { gap: 10 },
  footer: { gap: 10, paddingTop: 12, borderTopWidth: 1 },
});
