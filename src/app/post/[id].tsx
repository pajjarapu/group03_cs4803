import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Avatar } from '@/components/avatar';
import { TextLink } from '@/components/button';
import { Page } from '@/components/page';
import { PostCard } from '@/components/post-card';
import { TextField } from '@/components/text-field';
import { timeAgo, useFeed } from '@/store/feed-store';
import { useTheme } from '@/theme/use-theme';

export default function PostScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { colors } = useTheme();
  const { posts, addComment } = useFeed();
  const [draft, setDraft] = useState('');
  const post = posts.find((entry) => entry.id === id);
  const goBack = () => (router.canGoBack() ? router.back() : router.replace('/feed'));

  if (!post) {
    return (
      <Page title="Post" onBack={goBack} backLabel="Back to feed">
        <AppText variant="heading">Post not found</AppText>
        <TextLink label="Go to feed" onPress={() => router.replace('/feed')} style={{ alignSelf: 'flex-start', marginTop: 12 }} />
      </Page>
    );
  }

  const send = () => {
    if (!draft.trim()) return;
    addComment(post.id, draft);
    setDraft('');
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Page scroll title="Post" onBack={goBack} backLabel="Back to feed"
        footer={
          <View style={styles.composer}>
            <TextField
              placeholder="Add a comment"
              value={draft}
              onChangeText={setDraft}
              onSubmitEditing={send}
              returnKeyType="send"
              maxLength={280}
              containerStyle={{ flex: 1 }}
            />
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Post comment"
              accessibilityState={{ disabled: !draft.trim() }}
              disabled={!draft.trim()}
              onPress={send}
              style={[styles.send, { backgroundColor: colors.primary, opacity: draft.trim() ? 1 : 0.4 }]}>
              <Ionicons name="arrow-up" size={20} color={colors.onPrimary} />
            </Pressable>
          </View>
        }>
        <PostCard post={post} showCommentPreview={false} />

        <AppText accessibilityRole="header" variant="section" style={{ marginTop: 22 }}>
          Comments ({post.comments.length})
        </AppText>
        <View style={{ marginTop: 12, gap: 16 }}>
          {post.comments.map((comment) => (
            <View key={comment.id} style={styles.comment}>
              <Avatar name={comment.author.name} color={comment.author.color} size={32} />
              <View style={{ flex: 1, gap: 2 }}>
                <AppText variant="sub">
                  <AppText variant="sub" weight="semibold">{comment.author.name} </AppText>
                  <AppText variant="meta" color={colors.sub}>{timeAgo(comment.postedAt)}</AppText>
                </AppText>
                <AppText variant="sub">{comment.text}</AppText>
              </View>
            </View>
          ))}
          {post.comments.length === 0 && (
            <AppText variant="meta" color={colors.sub}>No comments yet.</AppText>
          )}
        </View>
      </Page>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  composer: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  send: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
  comment: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
});
