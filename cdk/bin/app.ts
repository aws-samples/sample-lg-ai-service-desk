#!/usr/bin/env node
import * as cdk from 'aws-cdk-lib';
import 'source-map-support/register';
import { ServiceDeskStack } from '../lib/service-desk-stack';

const app = new cdk.App();

new ServiceDeskStack(app, 'ServiceDeskStack', {
  env: {
    account: process.env.CDK_DEFAULT_ACCOUNT,
    region: 'us-east-1',
  },
});