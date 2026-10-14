import { App } from 'aws-cdk-lib';
import { ApiStack } from '../lib/api-stack';
import { SiteStack } from '../lib/site-stack';

const app = new App();
new ApiStack(app, 'AnimalNutritionTrackerApiStack');
new SiteStack(app, 'AnimalNutritionTrackerSiteStack');
