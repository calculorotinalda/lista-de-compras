import React, {
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import {
  Alert,
  Animated,
  FlatList,
  Keyboard,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  useColorScheme,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Feather, MaterialCommunityIcons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import {
  ExpoSpeechRecognitionModule,
  useSpeechRecognitionEvent,
} from "expo-speech-recognition";

import { Colors } from "@/constants/colors";
import {
  Category,
  ShoppingItem,
  useShoppingList,
} from "@/context/ShoppingListContext";

function useTheme() {
  const scheme = useColorScheme();
  return scheme === "dark" ? Colors.dark : Colors.light;
}

function ProgressBar({
  total,
  completed,
  theme,
}: {
  total: number;
  completed: number;
  theme: typeof Colors.light;
}) {
  const pct = total === 0 ? 0 : completed / total;
  const widthAnim = useRef(new Animated.Value(pct)).current;

  useEffect(() => {
    Animated.spring(widthAnim, {
      toValue: pct,
      useNativeDriver: false,
      tension: 60,
      friction: 8,
    }).start();
  }, [pct]);

  return (
    <View style={[styles.progressTrack, { backgroundColor: theme.surfaceSecondary }]}>
      <Animated.View
        style={[
          styles.progressFill,
          {
            backgroundColor: Colors.accent,
            width: widthAnim.interpolate({
              inputRange: [0, 1],
              outputRange: ["0%", "100%"],
            }),
          },
        ]}
      />
    </View>
  );
}

function CheckBox({
  checked,
  onPress,
  theme,
}: {
  checked: boolean;
  onPress: () => void;
  theme: typeof Colors.light;
}) {
  const scale = useRef(new Animated.Value(1)).current;

  const handlePress = () => {
    Animated.sequence([
      Animated.spring(scale, {
        toValue: 0.8,
        useNativeDriver: true,
        speed: 50,
        bounciness: 10,
      }),
      Animated.spring(scale, {
        toValue: 1,
        useNativeDriver: true,
        speed: 20,
        bounciness: 15,
      }),
    ]).start();
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    onPress();
  };

  return (
    <Pressable onPress={handlePress}>
      <Animated.View
        style={[
          styles.checkbox,
          {
            backgroundColor: checked ? Colors.accent : "transparent",
            borderColor: checked ? Colors.accent : theme.textMuted,
          },
          { transform: [{ scale }] },
        ]}
      >
        {checked && <Feather name="check" size={12} color="#fff" />}
      </Animated.View>
    </Pressable>
  );
}

function ItemRow({
  item,
  categoryId,
  theme,
}: {
  item: ShoppingItem;
  categoryId: string;
  theme: typeof Colors.light;
}) {
  const { toggleItem, removeItem } = useShoppingList();

  const handleDelete = () => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
    removeItem(categoryId, item.id);
  };

  return (
    <View style={[styles.itemRow, { backgroundColor: theme.surface, borderBottomColor: theme.border }]}>
      <CheckBox
        checked={item.completed}
        onPress={() => toggleItem(categoryId, item.id)}
        theme={theme}
      />
      <Text
        style={[
          styles.itemText,
          {
            color: item.completed ? theme.textMuted : theme.text,
            textDecorationLine: item.completed ? "line-through" : "none",
            fontFamily: "Inter_400Regular",
          },
        ]}
        numberOfLines={2}
      >
        {item.name}
      </Text>
      <Pressable
        onPress={handleDelete}
        hitSlop={8}
        style={({ pressed }) => [styles.itemDeleteBtn, { opacity: pressed ? 0.5 : 1 }]}
      >
        <Feather name="x" size={16} color={theme.textMuted} />
      </Pressable>
    </View>
  );
}

function CategoryCard({
  category,
  theme,
  onAddItem,
}: {
  category: Category;
  theme: typeof Colors.light;
  onAddItem: (categoryId: string) => void;
}) {
  const { removeCategory } = useShoppingList();
  const [expanded, setExpanded] = useState(true);
  const rotateAnim = useRef(new Animated.Value(1)).current;

  const toggleExpanded = () => {
    const next = !expanded;
    setExpanded(next);
    Animated.spring(rotateAnim, {
      toValue: next ? 1 : 0,
      useNativeDriver: true,
      speed: 30,
      bounciness: 0,
    }).start();
    Haptics.selectionAsync();
  };

  const handleDelete = () => {
    if (Platform.OS === "web") {
      const confirmed = window.confirm(`Remover "${category.name}" e todos os seus produtos?`);
      if (confirmed) {
        removeCategory(category.id);
      }
    } else {
      Alert.alert(
        "Remover categoria",
        `Remover "${category.name}" e todos os seus produtos?`,
        [
          { text: "Cancelar", style: "cancel" },
          {
            text: "Remover",
            style: "destructive",
            onPress: () => {
              Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
              removeCategory(category.id);
            },
          },
        ]
      );
    }
  };

  const completedCount = category.items.filter((i) => i.completed).length;
  const totalCount = category.items.length;

  return (
    <View style={[styles.categoryCard, { backgroundColor: theme.surface, borderColor: theme.border }]}>
      <View style={styles.categoryHeader}>
        <Pressable
          style={styles.categoryHeaderMain}
          onPress={toggleExpanded}
          android_ripple={{ color: theme.surfaceSecondary }}
        >
          <View style={[styles.categoryDot, { backgroundColor: Colors.accent }]} />
          <Text style={[styles.categoryName, { color: theme.text, fontFamily: "Inter_600SemiBold" }]}>
            {category.name}
          </Text>
          <Text style={[styles.categoryCount, { color: theme.textMuted, fontFamily: "Inter_400Regular" }]}>
            {completedCount}/{totalCount}
          </Text>
          <Animated.View
            style={{
              transform: [
                {
                  rotate: rotateAnim.interpolate({
                    inputRange: [0, 1],
                    outputRange: ["-90deg", "0deg"],
                  }),
                },
              ],
            }}
          >
            <Feather name="chevron-down" size={18} color={theme.textMuted} />
          </Animated.View>
        </Pressable>
        <Pressable
          onPress={handleDelete}
          hitSlop={8}
          style={({ pressed }) => [
            styles.categoryDeleteBtn,
            { backgroundColor: theme.surfaceSecondary, opacity: pressed ? 0.6 : 1 },
          ]}
        >
          <Feather name="trash-2" size={15} color={theme.danger} />
        </Pressable>
      </View>

      {expanded && (
        <>
          {category.items.length === 0 && (
            <View style={styles.emptyItems}>
              <Text style={[styles.emptyItemsText, { color: theme.textMuted, fontFamily: "Inter_400Regular" }]}>
                Nenhum produto. Adicione abaixo.
              </Text>
            </View>
          )}
          {category.items.map((item) => (
            <ItemRow key={item.id} item={item} categoryId={category.id} theme={theme} />
          ))}
          <Pressable
            style={[styles.addItemBtn, { borderTopColor: theme.border }]}
            onPress={() => {
              Haptics.selectionAsync();
              onAddItem(category.id);
            }}
          >
            <Feather name="plus" size={14} color={Colors.accent} />
            <Text style={[styles.addItemBtnText, { color: Colors.accent, fontFamily: "Inter_500Medium" }]}>
              Adicionar produto
            </Text>
          </Pressable>
        </>
      )}
    </View>
  );
}

function VoiceButton({
  onTranscript,
  theme,
  lang,
}: {
  onTranscript: (text: string) => void;
  theme: typeof Colors.light;
  lang: string;
}) {
  const [recording, setRecording] = useState(false);
  const pulseAnim = useRef(new Animated.Value(1)).current;
  const pulseLoop = useRef<Animated.CompositeAnimation | null>(null);

  useSpeechRecognitionEvent("result", (event) => {
    if (event.results?.[0]?.transcript) {
      onTranscript(event.results[0].transcript);
    }
  });

  useSpeechRecognitionEvent("end", () => {
    setRecording(false);
    stopPulse();
  });

  useSpeechRecognitionEvent("error", () => {
    setRecording(false);
    stopPulse();
  });

  const stopPulse = () => {
    pulseLoop.current?.stop();
    pulseAnim.setValue(1);
  };

  const startPulse = () => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, {
          toValue: 1.25,
          duration: 600,
          useNativeDriver: true,
        }),
        Animated.timing(pulseAnim, {
          toValue: 1,
          duration: 600,
          useNativeDriver: true,
        }),
      ])
    );
    pulseLoop.current = loop;
    loop.start();
  };

  const toggle = async () => {
    if (recording) {
      ExpoSpeechRecognitionModule.stop();
      setRecording(false);
      stopPulse();
    } else {
      try {
        const { granted } = await ExpoSpeechRecognitionModule.requestPermissionsAsync();
        if (!granted) {
          Alert.alert("Permissão negada", "Habilite o microfone nas configurações.");
          return;
        }
        ExpoSpeechRecognitionModule.start({ lang, interimResults: true, continuous: false });
        setRecording(true);
        startPulse();
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      } catch {
        Alert.alert("Erro", "Não foi possível iniciar o reconhecimento de voz.");
      }
    }
  };

  return (
    <Pressable onPress={toggle} style={styles.voiceButtonWrap}>
      <Animated.View
        style={[
          styles.voiceButton,
          {
            backgroundColor: recording ? theme.danger : theme.surfaceSecondary,
            transform: [{ scale: pulseAnim }],
          },
        ]}
      >
        <Feather
          name={recording ? "mic-off" : "mic"}
          size={20}
          color={recording ? "#fff" : theme.textSecondary}
        />
      </Animated.View>
    </Pressable>
  );
}

function AddModal({
  visible,
  onClose,
  onConfirm,
  title,
  placeholder,
  lang,
  theme,
}: {
  visible: boolean;
  onClose: () => void;
  onConfirm: (text: string) => void;
  title: string;
  placeholder: string;
  lang: string;
  theme: typeof Colors.light;
}) {
  const [text, setText] = useState("");
  const inputRef = useRef<TextInput>(null);

  useEffect(() => {
    if (visible) {
      setText("");
      setTimeout(() => inputRef.current?.focus(), 200);
    }
  }, [visible]);

  const confirm = () => {
    const trimmed = text.trim();
    if (!trimmed) return;
    onConfirm(trimmed);
    setText("");
    onClose();
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
      statusBarTranslucent
    >
      <Pressable style={styles.modalOverlay} onPress={() => { Keyboard.dismiss(); onClose(); }}>
        <Pressable
          style={[styles.modalBox, { backgroundColor: theme.surface }]}
          onPress={() => {}}
        >
          <Text style={[styles.modalTitle, { color: theme.text, fontFamily: "Inter_600SemiBold" }]}>
            {title}
          </Text>

          <View style={[styles.inputRow, { backgroundColor: theme.surfaceSecondary, borderColor: theme.border }]}>
            <TextInput
              ref={inputRef}
              style={[styles.input, { color: theme.text, fontFamily: "Inter_400Regular" }]}
              placeholder={placeholder}
              placeholderTextColor={theme.textMuted}
              value={text}
              onChangeText={setText}
              onSubmitEditing={confirm}
              returnKeyType="done"
            />
            <VoiceButton
              onTranscript={(t) => setText(t)}
              theme={theme}
              lang={lang}
            />
          </View>

          <View style={styles.modalActions}>
            <Pressable
              style={[styles.modalBtn, { backgroundColor: theme.surfaceSecondary }]}
              onPress={onClose}
            >
              <Text style={[styles.modalBtnText, { color: theme.textSecondary, fontFamily: "Inter_500Medium" }]}>
                Cancelar
              </Text>
            </Pressable>
            <Pressable
              style={[
                styles.modalBtn,
                { backgroundColor: text.trim() ? Colors.accent : theme.surfaceSecondary },
              ]}
              onPress={confirm}
            >
              <Text
                style={[
                  styles.modalBtnText,
                  {
                    color: text.trim() ? "#fff" : theme.textMuted,
                    fontFamily: "Inter_600SemiBold",
                  },
                ]}
              >
                Adicionar
              </Text>
            </Pressable>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

function MenuModal({
  visible,
  onClose,
  theme,
}: {
  visible: boolean;
  onClose: () => void;
  theme: typeof Colors.light;
}) {
  const [showAbout, setShowAbout] = useState(false);

  const handleExit = () => {
    onClose();
    if (Platform.OS === "web") {
      const confirmed = window.confirm("Tem certeza que deseja sair?");
      if (confirmed) {
        window.close();
      }
    } else if (Platform.OS === "android") {
      Alert.alert(
        "Sair",
        "Tem certeza que deseja sair?",
        [
          { text: "Cancelar", style: "cancel" },
          {
            text: "Sair",
            style: "destructive",
            onPress: () => {
              const { BackHandler } = require("react-native");
              BackHandler.exitApp();
            },
          },
        ]
      );
    }
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
      statusBarTranslucent
    >
      <Pressable style={styles.modalOverlay} onPress={onClose}>
        <Pressable
          style={[styles.menuBox, { backgroundColor: theme.surface }]}
          onPress={() => {}}
        >
          {showAbout ? (
            <>
              <View style={styles.menuHeader}>
                <Pressable onPress={() => setShowAbout(false)}>
                  <Feather name="arrow-left" size={20} color={theme.textSecondary} />
                </Pressable>
                <Text style={[styles.menuTitle, { color: theme.text, fontFamily: "Inter_600SemiBold" }]}>
                  Acerca de
                </Text>
                <View style={{ width: 20 }} />
              </View>
              <View style={styles.aboutContent}>
                <View style={[styles.aboutIcon, { backgroundColor: Colors.accent + "22" }]}>
                  <MaterialCommunityIcons name="cart-check" size={40} color={Colors.accent} />
                </View>
                <Text style={[styles.aboutAppName, { color: theme.text, fontFamily: "Inter_700Bold" }]}>
                  Lista de Compras
                </Text>
                <Text style={[styles.aboutVersion, { color: theme.textMuted, fontFamily: "Inter_400Regular" }]}>
                  Versão 1.0.0
                </Text>
                <Text style={[styles.aboutDesc, { color: theme.textSecondary, fontFamily: "Inter_400Regular" }]}>
                  Organize suas compras por categorias, marque os itens concluídos e adicione produtos por voz ou texto.
                </Text>
              </View>
            </>
          ) : (
            <>
              <View style={styles.menuHeader}>
                <Text style={[styles.menuTitle, { color: theme.text, fontFamily: "Inter_600SemiBold" }]}>
                  Menu
                </Text>
                <Pressable onPress={onClose}>
                  <Feather name="x" size={20} color={theme.textSecondary} />
                </Pressable>
              </View>

              <Pressable
                style={[styles.menuItem, { borderBottomColor: theme.border }]}
                onPress={() => setShowAbout(true)}
              >
                <View style={[styles.menuItemIcon, { backgroundColor: Colors.accent + "22" }]}>
                  <Feather name="info" size={18} color={Colors.accent} />
                </View>
                <Text style={[styles.menuItemText, { color: theme.text, fontFamily: "Inter_500Medium" }]}>
                  Acerca de
                </Text>
                <Feather name="chevron-right" size={16} color={theme.textMuted} />
              </Pressable>

              <Pressable
                style={[styles.menuItem, { borderBottomWidth: 0 }]}
                onPress={handleExit}
              >
                <View style={[styles.menuItemIcon, { backgroundColor: theme.danger + "22" }]}>
                  <Feather name="log-out" size={18} color={theme.danger} />
                </View>
                <Text style={[styles.menuItemText, { color: theme.danger, fontFamily: "Inter_500Medium" }]}>
                  Sair
                </Text>
                <Feather name="chevron-right" size={16} color={theme.textMuted} />
              </Pressable>
            </>
          )}
        </Pressable>
      </Pressable>
    </Modal>
  );
}

export default function ShoppingListScreen() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { categories, addCategory, addItem, totalItems, completedItems } = useShoppingList();
  const [showCategoryModal, setShowCategoryModal] = useState(false);
  const [showItemModal, setShowItemModal] = useState(false);
  const [targetCategoryId, setTargetCategoryId] = useState<string | null>(null);
  const [showMenu, setShowMenu] = useState(false);

  const openAddItem = useCallback((categoryId: string) => {
    setTargetCategoryId(categoryId);
    setShowItemModal(true);
  }, []);

  const topInset = Platform.OS === "web" ? Math.max(insets.top, 67) : insets.top;
  const bottomInset = Platform.OS === "web" ? Math.max(insets.bottom, 34) : insets.bottom;

  const progressPct =
    totalItems === 0
      ? 0
      : Math.round((completedItems / totalItems) * 100);

  return (
    <View style={[styles.container, { backgroundColor: theme.background }]}>
      <View
        style={[
          styles.header,
          {
            backgroundColor: theme.surface,
            paddingTop: topInset + 12,
            borderBottomColor: theme.border,
          },
        ]}
      >
        <View style={styles.headerTop}>
          <View style={styles.headerLeft}>
            <Text style={[styles.headerTitle, { color: theme.text, fontFamily: "Inter_700Bold" }]}>
              Lista de Compras
            </Text>
            <Text style={[styles.headerSub, { color: theme.textMuted, fontFamily: "Inter_400Regular" }]}>
              {totalItems === 0
                ? "Nenhum produto"
                : `${completedItems} de ${totalItems} ${totalItems === 1 ? "produto" : "produtos"}`}
            </Text>
          </View>
          <Pressable
            style={[styles.menuBtn, { backgroundColor: theme.surfaceSecondary }]}
            onPress={() => {
              Haptics.selectionAsync();
              setShowMenu(true);
            }}
          >
            <Feather name="menu" size={20} color={theme.textSecondary} />
          </Pressable>
        </View>

        {totalItems > 0 && (
          <View style={styles.progressRow}>
            <ProgressBar total={totalItems} completed={completedItems} theme={theme} />
            <Text style={[styles.progressLabel, { color: theme.textMuted, fontFamily: "Inter_400Regular" }]}>
              {progressPct}%
            </Text>
          </View>
        )}
      </View>

      <FlatList
        data={categories}
        keyExtractor={(cat) => cat.id}
        contentContainerStyle={[
          styles.listContent,
          { paddingBottom: bottomInset + 100 },
        ]}
        scrollEnabled={!!categories.length}
        showsVerticalScrollIndicator={false}
        ListEmptyComponent={
          <View style={styles.emptyState}>
            <View style={[styles.emptyIcon, { backgroundColor: Colors.accent + "18" }]}>
              <MaterialCommunityIcons
                name="cart-outline"
                size={48}
                color={Colors.accent}
              />
            </View>
            <Text style={[styles.emptyTitle, { color: theme.text, fontFamily: "Inter_600SemiBold" }]}>
              Sua lista está vazia
            </Text>
            <Text style={[styles.emptyDesc, { color: theme.textMuted, fontFamily: "Inter_400Regular" }]}>
              Crie uma categoria (ex: Frutas) e depois adicione produtos dentro dela
            </Text>
          </View>
        }
        renderItem={({ item }) => (
          <CategoryCard category={item} theme={theme} onAddItem={openAddItem} />
        )}
      />

      <View
        style={[
          styles.fab,
          {
            bottom: bottomInset + 24,
          },
        ]}
      >
        <Pressable
          style={({ pressed }) => [
            styles.fabButton,
            {
              backgroundColor: Colors.accent,
              transform: [{ scale: pressed ? 0.94 : 1 }],
              shadowColor: Colors.accent,
            },
          ]}
          onPress={() => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
            setShowCategoryModal(true);
          }}
        >
          <Feather name="plus" size={20} color="#fff" />
          <Text style={[styles.fabLabel, { fontFamily: "Inter_600SemiBold" }]}>
            Nova Categoria
          </Text>
        </Pressable>
      </View>

      <AddModal
        visible={showCategoryModal}
        onClose={() => setShowCategoryModal(false)}
        onConfirm={addCategory}
        title="Nova categoria"
        placeholder="Ex: Frutas, Laticínios..."
        lang="pt-BR"
        theme={theme}
      />

      <AddModal
        visible={showItemModal}
        onClose={() => {
          setShowItemModal(false);
          setTargetCategoryId(null);
        }}
        onConfirm={(name) => {
          if (targetCategoryId) addItem(targetCategoryId, name);
        }}
        title="Novo produto"
        placeholder="Ex: Leite, Pão, Maçã..."
        lang="pt-BR"
        theme={theme}
      />

      <MenuModal
        visible={showMenu}
        onClose={() => setShowMenu(false)}
        theme={theme}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    paddingHorizontal: 20,
    paddingBottom: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 3,
  },
  headerTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 10,
  },
  headerLeft: {
    flex: 1,
  },
  headerTitle: {
    fontSize: 26,
    lineHeight: 32,
  },
  headerSub: {
    fontSize: 13,
    marginTop: 2,
  },
  menuBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
  },
  progressRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  progressTrack: {
    flex: 1,
    height: 6,
    borderRadius: 3,
    overflow: "hidden",
  },
  progressFill: {
    height: "100%",
    borderRadius: 3,
  },
  progressLabel: {
    fontSize: 12,
    width: 36,
    textAlign: "right",
  },
  listContent: {
    padding: 16,
    gap: 12,
  },
  categoryCard: {
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: "hidden",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 6,
    elevation: 2,
  },
  categoryHeader: {
    flexDirection: "row",
    alignItems: "center",
    paddingRight: 12,
  },
  categoryHeaderMain: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 14,
    gap: 10,
  },
  categoryDeleteBtn: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  categoryDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  categoryName: {
    flex: 1,
    fontSize: 16,
  },
  categoryCount: {
    fontSize: 13,
  },
  emptyItems: {
    paddingHorizontal: 16,
    paddingBottom: 8,
  },
  emptyItemsText: {
    fontSize: 13,
  },
  itemRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingLeft: 16,
    paddingRight: 12,
    paddingVertical: 11,
    gap: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  itemDeleteBtn: {
    width: 30,
    height: 30,
    alignItems: "center",
    justifyContent: "center",
  },
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    alignItems: "center",
    justifyContent: "center",
  },
  itemText: {
    flex: 1,
    fontSize: 15,
    lineHeight: 20,
  },
  addItemBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  addItemBtnText: {
    fontSize: 13,
  },
  fab: {
    position: "absolute",
    right: 20,
    left: 20,
    alignItems: "center",
  },
  fabButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingHorizontal: 28,
    height: 54,
    borderRadius: 27,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.35,
    shadowRadius: 10,
    elevation: 8,
  },
  fabLabel: {
    color: "#fff",
    fontSize: 16,
  },
  emptyState: {
    alignItems: "center",
    justifyContent: "center",
    paddingTop: 80,
    gap: 12,
  },
  emptyIcon: {
    width: 96,
    height: 96,
    borderRadius: 48,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 8,
  },
  emptyTitle: {
    fontSize: 20,
  },
  emptyDesc: {
    fontSize: 14,
    textAlign: "center",
    paddingHorizontal: 40,
    lineHeight: 20,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.45)",
    alignItems: "center",
    justifyContent: "center",
  },
  modalBox: {
    width: "86%",
    maxWidth: 400,
    borderRadius: 20,
    padding: 24,
    gap: 16,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.2,
    shadowRadius: 24,
    elevation: 10,
  },
  modalTitle: {
    fontSize: 18,
  },
  inputRow: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 14,
    height: 52,
    gap: 8,
  },
  input: {
    flex: 1,
    fontSize: 16,
    height: "100%",
  },
  voiceButtonWrap: {
    padding: 4,
  },
  voiceButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
  },
  modalActions: {
    flexDirection: "row",
    gap: 10,
  },
  modalBtn: {
    flex: 1,
    height: 48,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  modalBtnText: {
    fontSize: 15,
  },
  menuBox: {
    width: "86%",
    maxWidth: 340,
    borderRadius: 20,
    padding: 20,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.2,
    shadowRadius: 24,
    elevation: 10,
  },
  menuHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 16,
  },
  menuTitle: {
    fontSize: 18,
  },
  menuItem: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: 12,
  },
  menuItemIcon: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  menuItemText: {
    flex: 1,
    fontSize: 16,
  },
  aboutContent: {
    alignItems: "center",
    paddingVertical: 16,
    gap: 8,
  },
  aboutIcon: {
    width: 80,
    height: 80,
    borderRadius: 24,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 8,
  },
  aboutAppName: {
    fontSize: 22,
  },
  aboutVersion: {
    fontSize: 13,
  },
  aboutDesc: {
    fontSize: 14,
    textAlign: "center",
    lineHeight: 21,
    paddingTop: 8,
  },
});
