import { createMealModule } from '@/services/meal-module'
import { mealHome, mealCommand } from '@/api/meals'
export default createMealModule({ home: mealHome, command: mealCommand })
