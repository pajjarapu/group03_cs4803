import { useRouter } from 'expo-router';
import { View } from 'react-native';

import { HeaderIconButton } from '@/components/app-header';
import { Page } from '@/components/page';
import { PostCard } from '@/components/post-card';
import { useFeed } from '@/store/feed-store';

export default function FeedScreen() {
  const router = useRouter();
  const { posts } = useFeed();

  return (
    <Page
      scroll
      title="Feed"
      headerRight={<HeaderIconButton icon="add-circle-outline" label="Share a meal" onPress={() => router.push('/share')} />}>
      <View style={{ gap: 16 }}>
        {posts.map((post) => <PostCard key={post.id} post={post} />)}
      </View>
    </Page>
  );
}
