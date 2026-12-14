#!/usr/bin/env node
import * as cdk from "aws-cdk-lib";

import { defineProduction } from "../lib/app";

const app = new cdk.App();
defineProduction(app);
app.synth();
