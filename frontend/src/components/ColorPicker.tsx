import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Modal,
  ScrollView,
  TextInput,
  Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS } from '../utils/constants';
import Slider from '@react-native-community/slider';

interface ColorPickerProps {
  label: string;
  color: string;
  onColorChange: (color: string) => void;
}

// Predefined color palettes
const PRESET_COLORS = {
  primary: [
    '#1A3557', '#2563EB', '#1a73e8', '#0d47a1', '#374151',
    '#DC2626', '#059669', '#7C3AED', '#DB2777', '#EA580C',
  ],
  accent: [
    '#F4841E', '#10B981', '#00c853', '#F59E0B', '#6366F1',
    '#EF4444', '#14B8A6', '#8B5CF6', '#EC4899', '#F97316',
  ],
  neutral: [
    '#1C1C1E', '#374151', '#4B5563', '#6B7280', '#9CA3AF',
    '#D1D5DB', '#E5E7EB', '#F3F4F6', '#F9FAFB', '#FFFFFF',
  ],
};

// Helper functions for color manipulation
const hexToRgb = (hex: string): { r: number; g: number; b: number } | null => {
  const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
  return result ? {
    r: parseInt(result[1], 16),
    g: parseInt(result[2], 16),
    b: parseInt(result[3], 16),
  } : null;
};

const rgbToHex = (r: number, g: number, b: number): string => {
  return '#' + [r, g, b].map(x => {
    const hex = Math.round(x).toString(16);
    return hex.length === 1 ? '0' + hex : hex;
  }).join('');
};

const hslToRgb = (h: number, s: number, l: number): { r: number; g: number; b: number } => {
  s /= 100;
  l /= 100;
  const a = s * Math.min(l, 1 - l);
  const f = (n: number) => {
    const k = (n + h / 30) % 12;
    return l - a * Math.max(Math.min(k - 3, 9 - k, 1), -1);
  };
  return { r: f(0) * 255, g: f(8) * 255, b: f(4) * 255 };
};

const rgbToHsl = (r: number, g: number, b: number): { h: number; s: number; l: number } => {
  r /= 255;
  g /= 255;
  b /= 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  let h = 0;
  let s = 0;
  const l = (max + min) / 2;

  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case r: h = ((g - b) / d + (g < b ? 6 : 0)) * 60; break;
      case g: h = ((b - r) / d + 2) * 60; break;
      case b: h = ((r - g) / d + 4) * 60; break;
    }
  }
  return { h, s: s * 100, l: l * 100 };
};

export const ColorPicker: React.FC<ColorPickerProps> = ({
  label,
  color,
  onColorChange,
}) => {
  const [showPicker, setShowPicker] = useState(false);
  const [tempColor, setTempColor] = useState(color);
  const [hue, setHue] = useState(0);
  const [saturation, setSaturation] = useState(100);
  const [lightness, setLightness] = useState(50);
  const [hexInput, setHexInput] = useState(color);

  const openPicker = () => {
    setTempColor(color);
    setHexInput(color);
    const rgb = hexToRgb(color);
    if (rgb) {
      const hsl = rgbToHsl(rgb.r, rgb.g, rgb.b);
      setHue(hsl.h);
      setSaturation(hsl.s);
      setLightness(hsl.l);
    }
    setShowPicker(true);
  };

  const handleHueChange = (value: number) => {
    setHue(value);
    const rgb = hslToRgb(value, saturation, lightness);
    const hex = rgbToHex(rgb.r, rgb.g, rgb.b);
    setTempColor(hex);
    setHexInput(hex);
  };

  const handleSaturationChange = (value: number) => {
    setSaturation(value);
    const rgb = hslToRgb(hue, value, lightness);
    const hex = rgbToHex(rgb.r, rgb.g, rgb.b);
    setTempColor(hex);
    setHexInput(hex);
  };

  const handleLightnessChange = (value: number) => {
    setLightness(value);
    const rgb = hslToRgb(hue, saturation, value);
    const hex = rgbToHex(rgb.r, rgb.g, rgb.b);
    setTempColor(hex);
    setHexInput(hex);
  };

  const handlePresetSelect = (presetColor: string) => {
    setTempColor(presetColor);
    setHexInput(presetColor);
    const rgb = hexToRgb(presetColor);
    if (rgb) {
      const hsl = rgbToHsl(rgb.r, rgb.g, rgb.b);
      setHue(hsl.h);
      setSaturation(hsl.s);
      setLightness(hsl.l);
    }
  };

  const handleHexInput = (text: string) => {
    setHexInput(text);
    if (/^#[0-9A-Fa-f]{6}$/.test(text)) {
      setTempColor(text);
      const rgb = hexToRgb(text);
      if (rgb) {
        const hsl = rgbToHsl(rgb.r, rgb.g, rgb.b);
        setHue(hsl.h);
        setSaturation(hsl.s);
        setLightness(hsl.l);
      }
    }
  };

  const handleConfirm = () => {
    onColorChange(tempColor);
    setShowPicker(false);
  };

  const handleCancel = () => {
    setShowPicker(false);
  };

  return (
    <>
      <TouchableOpacity style={styles.colorButton} onPress={openPicker}>
        <View style={[styles.colorPreview, { backgroundColor: color }]} />
        <Text style={styles.colorLabel}>{label}</Text>
        <Ionicons name="chevron-forward" size={18} color={COLORS.textSecondary} />
      </TouchableOpacity>

      <Modal
        visible={showPicker}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={handleCancel}
      >
        <View style={styles.modalContainer}>
          <View style={styles.modalHeader}>
            <TouchableOpacity onPress={handleCancel}>
              <Text style={styles.cancelButton}>Cancel</Text>
            </TouchableOpacity>
            <Text style={styles.modalTitle}>{label}</Text>
            <TouchableOpacity onPress={handleConfirm}>
              <Text style={styles.confirmButton}>Done</Text>
            </TouchableOpacity>
          </View>

          <ScrollView style={styles.modalContent} showsVerticalScrollIndicator={false}>
            {/* Color Preview */}
            <View style={styles.previewSection}>
              <View style={[styles.largePreview, { backgroundColor: tempColor }]} />
              <View style={styles.hexInputContainer}>
                <Text style={styles.hexLabel}>HEX</Text>
                <TextInput
                  style={styles.hexInput}
                  value={hexInput}
                  onChangeText={handleHexInput}
                  placeholder="#000000"
                  autoCapitalize="characters"
                  maxLength={7}
                />
              </View>
            </View>

            {/* Hue Slider */}
            <View style={styles.sliderSection}>
              <Text style={styles.sliderLabel}>Hue</Text>
              <View style={styles.sliderContainer}>
                <View style={styles.hueGradient}>
                  {[0, 60, 120, 180, 240, 300, 360].map((h, index) => (
                    <View
                      key={index}
                      style={[
                        styles.hueSegment,
                        { backgroundColor: `hsl(${h}, 100%, 50%)` },
                      ]}
                    />
                  ))}
                </View>
                <Slider
                  style={styles.slider}
                  minimumValue={0}
                  maximumValue={360}
                  value={hue}
                  onValueChange={handleHueChange}
                  minimumTrackTintColor="transparent"
                  maximumTrackTintColor="transparent"
                  thumbTintColor={COLORS.primary}
                />
              </View>
            </View>

            {/* Saturation Slider */}
            <View style={styles.sliderSection}>
              <Text style={styles.sliderLabel}>Saturation</Text>
              <View style={styles.sliderContainer}>
                <View style={[styles.saturationGradient, { 
                  backgroundColor: `hsl(${hue}, 100%, 50%)`,
                }]}>
                  <View style={styles.saturationOverlay} />
                </View>
                <Slider
                  style={styles.slider}
                  minimumValue={0}
                  maximumValue={100}
                  value={saturation}
                  onValueChange={handleSaturationChange}
                  minimumTrackTintColor="transparent"
                  maximumTrackTintColor="transparent"
                  thumbTintColor={COLORS.primary}
                />
              </View>
            </View>

            {/* Lightness Slider */}
            <View style={styles.sliderSection}>
              <Text style={styles.sliderLabel}>Lightness</Text>
              <View style={styles.sliderContainer}>
                <View style={styles.lightnessGradient}>
                  <View style={[styles.lightnessLeft, { backgroundColor: '#000' }]} />
                  <View style={[styles.lightnessCenter, { backgroundColor: `hsl(${hue}, ${saturation}%, 50%)` }]} />
                  <View style={[styles.lightnessRight, { backgroundColor: '#fff' }]} />
                </View>
                <Slider
                  style={styles.slider}
                  minimumValue={0}
                  maximumValue={100}
                  value={lightness}
                  onValueChange={handleLightnessChange}
                  minimumTrackTintColor="transparent"
                  maximumTrackTintColor="transparent"
                  thumbTintColor={COLORS.primary}
                />
              </View>
            </View>

            {/* Preset Colors */}
            <View style={styles.presetsSection}>
              <Text style={styles.presetsTitle}>Primary Colors</Text>
              <View style={styles.presetRow}>
                {PRESET_COLORS.primary.map((presetColor, index) => (
                  <TouchableOpacity
                    key={index}
                    style={[
                      styles.presetColor,
                      { backgroundColor: presetColor },
                      tempColor === presetColor && styles.presetColorSelected,
                    ]}
                    onPress={() => handlePresetSelect(presetColor)}
                  />
                ))}
              </View>

              <Text style={styles.presetsTitle}>Accent Colors</Text>
              <View style={styles.presetRow}>
                {PRESET_COLORS.accent.map((presetColor, index) => (
                  <TouchableOpacity
                    key={index}
                    style={[
                      styles.presetColor,
                      { backgroundColor: presetColor },
                      tempColor === presetColor && styles.presetColorSelected,
                    ]}
                    onPress={() => handlePresetSelect(presetColor)}
                  />
                ))}
              </View>

              <Text style={styles.presetsTitle}>Neutral Colors</Text>
              <View style={styles.presetRow}>
                {PRESET_COLORS.neutral.map((presetColor, index) => (
                  <TouchableOpacity
                    key={index}
                    style={[
                      styles.presetColor,
                      { backgroundColor: presetColor },
                      tempColor === presetColor && styles.presetColorSelected,
                    ]}
                    onPress={() => handlePresetSelect(presetColor)}
                  />
                ))}
              </View>
            </View>
          </ScrollView>
        </View>
      </Modal>
    </>
  );
};

const styles = StyleSheet.create({
  colorButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.cardBg,
    borderRadius: 12,
    padding: 14,
    marginBottom: 10,
  },
  colorPreview: {
    width: 32,
    height: 32,
    borderRadius: 8,
    marginRight: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  colorLabel: {
    flex: 1,
    fontSize: 15,
    color: COLORS.text,
    fontWeight: '500',
  },
  modalContainer: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  modalTitle: {
    fontSize: 17,
    fontWeight: '600',
    color: COLORS.text,
  },
  cancelButton: {
    fontSize: 16,
    color: COLORS.textSecondary,
  },
  confirmButton: {
    fontSize: 16,
    color: COLORS.primary,
    fontWeight: '600',
  },
  modalContent: {
    flex: 1,
    padding: 20,
  },
  previewSection: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 30,
    gap: 16,
  },
  largePreview: {
    width: 80,
    height: 80,
    borderRadius: 16,
    borderWidth: 2,
    borderColor: COLORS.border,
  },
  hexInputContainer: {
    flex: 1,
  },
  hexLabel: {
    fontSize: 12,
    color: COLORS.textSecondary,
    marginBottom: 6,
    fontWeight: '600',
  },
  hexInput: {
    fontSize: 18,
    fontWeight: '600',
    color: COLORS.text,
    backgroundColor: COLORS.cardBg,
    borderRadius: 10,
    padding: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  sliderSection: {
    marginBottom: 24,
  },
  sliderLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.text,
    marginBottom: 10,
  },
  sliderContainer: {
    height: 40,
    position: 'relative',
    justifyContent: 'center',
  },
  hueGradient: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: 20,
    borderRadius: 10,
    flexDirection: 'row',
    overflow: 'hidden',
  },
  hueSegment: {
    flex: 1,
  },
  saturationGradient: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: 20,
    borderRadius: 10,
    overflow: 'hidden',
  },
  saturationOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'white',
    opacity: 0.5,
  },
  lightnessGradient: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: 20,
    borderRadius: 10,
    flexDirection: 'row',
    overflow: 'hidden',
  },
  lightnessLeft: {
    flex: 1,
  },
  lightnessCenter: {
    flex: 1,
  },
  lightnessRight: {
    flex: 1,
  },
  slider: {
    width: '100%',
    height: 40,
  },
  presetsSection: {
    marginTop: 10,
  },
  presetsTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.text,
    marginBottom: 12,
    marginTop: 8,
  },
  presetRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginBottom: 16,
  },
  presetColor: {
    width: 44,
    height: 44,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: 'transparent',
  },
  presetColorSelected: {
    borderColor: COLORS.primary,
    borderWidth: 3,
  },
});

export default ColorPicker;
