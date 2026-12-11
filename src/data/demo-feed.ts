import type { FeedPost } from '@/store/feed-store';

/** Sample posts for the prototype feed. Photos and recipes come from TheMealDB. */
const hoursAgo = (hours: number) => new Date(Date.now() - hours * 60 * 60 * 1000).toISOString();

const maya = { name: 'Maya R.', color: '#FFC531' };
const jordan = { name: 'Jordan K.', color: '#DDF0E3' };
const priya = { name: 'Priya S.', color: '#FAF0DE' };
const leo = { name: 'Leo M.', color: '#EAEAFF' };
const sam = { name: 'Sam T.', color: '#F8D9CA' };

export const DEMO_FEED: FeedPost[] = [
  {
    id: 'demo-post-1',
    author: maya,
    photoUri: 'https://www.themealdb.com/images/media/meals/ustsqw1468250014.jpg',
    recipeId: '52771',
    recipeName: 'Spicy Arrabiata Penne',
    caption: 'Dorm kitchen pasta night. Went heavy on the chili flakes 🌶️',
    postedAt: hoursAgo(2),
    likes: 24,
    liked: false,
    comments: [
      { id: 'c1', author: jordan, text: 'This looks so good. How long did it take?', postedAt: hoursAgo(1.5) },
      { id: 'c2', author: maya, text: 'About 25 minutes start to finish!', postedAt: hoursAgo(1.2) },
    ],
  },
  {
    id: 'demo-post-2',
    author: priya,
    photoUri: 'https://www.themealdb.com/images/media/meals/1548772327.jpg',
    recipeId: '52959',
    recipeName: 'Baked salmon with fennel & tomatoes',
    caption: 'First time cooking fish and it actually worked.',
    postedAt: hoursAgo(7),
    likes: 41,
    liked: true,
    comments: [
      { id: 'c3', author: leo, text: 'Fennel is such an underrated vegetable', postedAt: hoursAgo(6) },
    ],
  },
  {
    id: 'demo-post-3',
    author: jordan,
    photoUri: 'https://www.themealdb.com/images/media/meals/wvpsxx1468256321.jpg',
    recipeId: '52772',
    recipeName: 'Teriyaki Chicken Casserole',
    caption: 'Meal prep for the week, done in one dish.',
    postedAt: hoursAgo(26),
    likes: 17,
    liked: false,
    comments: [],
  },
  {
    id: 'demo-post-4',
    author: sam,
    photoUri: 'https://www.themealdb.com/images/media/meals/58oia61564916529.jpg',
    recipeId: '52977',
    recipeName: 'Corba',
    caption: 'Lentil soup for a rainy day.',
    postedAt: hoursAgo(50),
    likes: 9,
    liked: false,
    comments: [
      { id: 'c4', author: priya, text: 'Saving this one for exam week', postedAt: hoursAgo(48) },
      { id: 'c5', author: maya, text: 'Same!!', postedAt: hoursAgo(47) },
      { id: 'c6', author: sam, text: 'It reheats really well too', postedAt: hoursAgo(46) },
    ],
  },
  {
    id: 'demo-post-5',
    author: leo,
    photoUri: 'https://www.themealdb.com/images/media/meals/sytuqu1511553755.jpg',
    recipeId: '52874',
    recipeName: 'Beef and Mustard Pie',
    caption: 'Weekend project. The crust took two tries.',
    postedAt: hoursAgo(80),
    likes: 33,
    liked: false,
    comments: [],
  },
];
