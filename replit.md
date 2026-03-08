# Lista de Compras — Shopping List App

A beautiful, modern mobile shopping list app built with Expo React Native.

## Architecture

- **Frontend**: Expo Router (file-based routing), React Native
- **State**: React Context + AsyncStorage for local persistence
- **Backend**: Express.js (serves landing page and static assets only)
- **Fonts**: Inter (Google Fonts)
- **Icons**: @expo/vector-icons (Feather, Ionicons, MaterialCommunityIcons)

## Features

- **Categories**: Create, rename (coming), and delete shopping categories with swipe-to-delete
- **Items**: Add, remove, and mark items as completed per category
- **Voice Input**: Add items or categories by microphone using expo-speech-recognition (pt-BR)
- **Animations**: Animated progress bar, checkbox bounce, chevron rotation
- **Menu**: About screen and Exit option via hamburger menu modal
- **Persistence**: All data saved to AsyncStorage, survives app restarts
- **Dark/Light theme**: Automatically adapts to system color scheme
- **Swipe to delete**: Gesture-based deletion for categories and items

## Project Structure

```
app/
  _layout.tsx        # Root layout with providers (ShoppingListProvider)
  index.tsx          # Main shopping list screen (all components inline)
context/
  ShoppingListContext.tsx  # Global state management with AsyncStorage
constants/
  colors.ts          # Theme palette (teal/emerald green accent)
assets/images/
  icon.png           # AI-generated app icon
  splash-icon.png    # AI-generated splash icon
```

## Color Palette

- Background: `#F5F7F6` (light) / `#0D2B2B` (dark teal)
- Surface: `#FFFFFF` / `#163A3A`
- Accent: `#2ECC71` (emerald green)
- Danger: `#E74C3C`

## Running

- Frontend: `npm run expo:dev` (port 8081)
- Backend: `npm run server:dev` (port 5000)
