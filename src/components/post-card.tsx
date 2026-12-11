import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { useSaveRecipe } from '@/hooks/use-save-recipe';
import { timeAgo, useFeed, type FeedPost } from '@/store/feed-store';
import { Fonts, Radius } from '@/theme/tokens';
import { useTheme } from '@/theme/use-theme';

import { AppText } from './app-text';
import { Avatar } from './avatar';

type PostCardProps = {
  post: FeedPost;
  /** Show "View all comments" and a preview of the latest comment. Off on the post screen. */
  showCommentPreview?: boolean;
};

export function PostCard({ post, showCommentPreview = true }: PostCardProps) {
  const { colors } = useTheme();
  const router = useRouter();
  const { toggleLike } = useFeed();
  const { isSaved, toggleSave } = useSaveRecipe();
  const saved = isSaved(post.recipeId);
  const openRecipe = () => router.push({ pathname: '/recipe/[id]', params: { id: post.recipeId } });
  const openPost = () => router.push({ pathname: '/post/[id]', params: { id: post.id } });
  const latest = post.comments[post.comments.length - 1];
  const commentCount = post.comments.length;

  return (
    <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.line }]}>
      <View style={styles.header}>
        <Avatar name={post.author.name} color={post.author.color} />
        <AppText variant="cardTitle" style={{ flex: 1 }}>{post.author.name}</AppText>
        <AppText variant="meta" color={colors.sub}>{timeAgo(post.postedAt)}</AppText>
      </View>

      <Pressable
        accessibilityRole="link"
        accessibilityLabel={`Photo of ${post.recipeName} by ${post.author.name}. Open recipe.`}
        onPress={openRecipe}
        style={[styles.photo, { backgroundColor: colors.placeholder }]}>
        <Image source={{ uri: post.photoUri }} style={StyleSheet.absoluteFill} contentFit="cover" transition={150} />
        <View style={styles.tag}>
          <Ionicons name="restaurant" size={14} color="#FFFFFF" />
          <AppText numberOfLines={1} style={styles.tagText}>{post.recipeName}</AppText>
          <Ionicons name="chevron-forward" size={14} color="#FFFFFF" />
        </View>
      </Pressable>

      <View style={styles.actions}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={post.liked ? 'Unlike' : 'Like'}
          accessibilityState={{ selected: post.liked }}
          onPress={() => toggleLike(post.id)}
          style={({ pressed }) => [styles.action, { opacity: pressed ? 0.6 : 1 }]}>
          <Ionicons name={post.liked ? 'heart' : 'heart-outline'} size={24} color={post.liked ? colors.accent : colors.fg} />
          <AppText variant="label" style={{ fontFamily: Fonts.semibold }}>{post.likes}</AppText>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${commentCount} comment${commentCount === 1 ? '' : 's'}. Open comments.`}
          onPress={openPost}
          style={({ pressed }) => [styles.action, { opacity: pressed ? 0.6 : 1 }]}>
          <Ionicons name="chatbubble-outline" size={22} color={colors.fg} />
          <AppText variant="label" style={{ fontFamily: Fonts.semibold }}>{commentCount}</AppText>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={saved ? `Remove ${post.recipeName} from your profile` : `Save ${post.recipeName} to your profile`}
          accessibilityState={{ selected: saved }}
          onPress={() => toggleSave({ id: post.recipeId, name: post.recipeName, imageUrl: post.photoUri })}
          style={({ pressed }) => [styles.action, { marginLeft: 'auto', opacity: pressed ? 0.6 : 1 }]}>
          <Ionicons name={saved ? 'bookmark' : 'bookmark-outline'} size={22} color={saved ? colors.primary : colors.fg} />
        </Pressable>
      </View>

      <View style={styles.body}>
        {post.caption ? (
          <AppText variant="sub">
            <AppText variant="sub" style={{ fontFamily: Fonts.semibold }}>{post.author.name} </AppText>
            {post.caption}
          </AppText>
        ) : null}
        {showCommentPreview && latest && (
          <>
            <AppText variant="sub" numberOfLines={2}>
              <AppText variant="sub" style={{ fontFamily: Fonts.semibold }}>{latest.author.name} </AppText>
              {latest.text}
            </AppText>
            {commentCount > 1 && (
              <Pressable accessibilityRole="button" onPress={openPost} hitSlop={{ top: 12, bottom: 12 }} style={{ alignSelf: 'flex-start' }}>
                <AppText variant="meta" color={colors.sub}>View all {commentCount} comments</AppText>
              </Pressable>
            )}
          </>
        )}
        {showCommentPreview && !latest && (
          <Pressable accessibilityRole="button" onPress={openPost} hitSlop={{ top: 12, bottom: 12 }} style={{ alignSelf: 'flex-start' }}>
            <AppText variant="meta" color={colors.sub}>Add a comment</AppText>
          </Pressable>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderRadius: Radius.xxl, overflow: 'hidden' },
  header: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 14, paddingVertical: 12 },
  photo: { width: '100%', aspectRatio: 1, justifyContent: 'flex-end' },
  tag: {
    flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', maxWidth: '90%',
    margin: 12, paddingHorizontal: 12, paddingVertical: 8, borderRadius: Radius.pill, backgroundColor: 'rgba(20, 24, 21, 0.72)',
  },
  tagText: { fontFamily: Fonts.semibold, fontSize: 13, lineHeight: 18, color: '#FFFFFF', flexShrink: 1 },
  actions: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 6, paddingTop: 4 },
  action: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 44, paddingHorizontal: 8 },
  body: { gap: 6, paddingHorizontal: 14, paddingBottom: 14 },
});
