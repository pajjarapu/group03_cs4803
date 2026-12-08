export const fixtureMeals = [
  {
    idMeal: '52772', strMeal: 'Teriyaki Chicken Casserole', strCategory: 'Chicken',
    strInstructions: 'Cook the rice. Add the chicken to the skillet and simmer for 10 minutes.',
    strMealThumb: 'https://www.themealdb.com/images/media/meals/wvpsxx1468256321.jpg',
    strIngredient1: 'Rice', strMeasure1: '1 cup', strIngredient2: 'Chicken', strMeasure2: '1 breast',
  },
  {
    idMeal: '52771', strMeal: 'Spicy Arrabiata Penne', strCategory: 'Vegetarian',
    strInstructions: 'Cook the penne. Simmer the tomatoes in a pan and add the pasta.',
    strMealThumb: 'https://www.themealdb.com/images/media/meals/ustsqw1468250014.jpg',
    strIngredient1: 'Penne Rigate', strMeasure1: '1 pound', strIngredient2: 'Tomatoes', strMeasure2: '2',
  },
];

export function fixtureFetch(url) {
  const mealId = url.searchParams.get('i');
  const meals = mealId ? fixtureMeals.filter(({ idMeal }) => mealId === idMeal) : fixtureMeals;
  return Promise.resolve(Response.json({ meals: meals.length ? meals : null }));
}
