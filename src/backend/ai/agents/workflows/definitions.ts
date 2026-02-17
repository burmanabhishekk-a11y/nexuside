
import { Workflow } from './workflow-engine';

export const FEATURE_IMPLEMENTATION_WORKFLOW: Workflow = {
  id: 'feature-implementation',
  name: 'Feature Implementation',
  description: 'Implements a feature starting from high-level requirements to code.',
  type: 'sequential',
  steps: [
    {
      id: 'plan',
      name: 'Architecture Plan',
      agentName: 'architect',
      instruction: `Analyze the following requirement and create a detailed implementation plan.
Requirement: {{input}}

Output the plan in Markdown format.`
    },
    {
      id: 'code',
      name: 'Code Implementation',
      agentName: 'coder',
      instruction: `Implement the following plan. Write the code to files.
Plan: {{plan}}`
    }
  ]
};

export const BUG_FIX_WORKFLOW: Workflow = {
  id: 'bug-fix',
  name: 'Bug Fix',
  description: 'Diagnoses and fixes a reported bug.',
  type: 'sequential',
  steps: [
    {
      id: 'diagnosis',
      name: 'Diagnosis',
      agentName: 'debugger',
      instruction: `Analyze the following bug report and identify the root cause.
Bug Report: {{input}}`
    },
    {
      id: 'fix',
      name: 'Fix Implementation',
      agentName: 'coder',
      instruction: `Implement a fix for the identified issue.
Diagnosis: {{diagnosis}}`
    } // Could add a verification step here with 'tester' agent
  ]
};

export const FULL_STACK_FEATURE_WORKFLOW: Workflow = {
  id: 'fullstack-feature',
  name: 'Full Stack Feature',
  description: 'Complete feature implementation with frontend, backend, and tests.',
  type: 'hierarchical',
  steps: [
    {
      id: 'design',
      name: 'System Design',
      agentName: 'architect',
      instruction: `Design a complete system for the following requirement.
Requirement: {{input}}

Include API design, database schema, and component architecture.`,
      subSteps: [
        {
          id: 'api-design',
          name: 'API Design',
          agentName: 'architect',
          instruction: `Design the REST/GraphQL API endpoints for: {{input}}`
        },
        {
          id: 'db-schema',
          name: 'Database Schema',
          agentName: 'architect',
          instruction: `Design the database schema for: {{input}}`
        },
        {
          id: 'ui-design',
          name: 'UI/UX Design',
          agentName: 'architect',
          instruction: `Design the UI components and user flow for: {{input}}`
        }
      ],
      parallel: true
    },
    {
      id: 'implementation',
      name: 'Implementation',
      agentName: 'coder',
      instruction: `Implement the following design.
Design: {{design}}`,
      subSteps: [
        {
          id: 'backend-impl',
          name: 'Backend Implementation',
          agentName: 'coder',
          instruction: `Implement the backend API and database for: {{design}}`
        },
        {
          id: 'frontend-impl',
          name: 'Frontend Implementation',
          agentName: 'coder',
          instruction: `Implement the frontend components for: {{design}}`
        }
      ],
      parallel: true
    },
    {
      id: 'testing',
      name: 'Testing',
      agentName: 'tester',
      instruction: `Write tests for the implemented feature.
Implementation: {{implementation}}`,
      subSteps: [
        {
          id: 'unit-tests',
          name: 'Unit Tests',
          agentName: 'tester',
          instruction: `Write unit tests for: {{backend-impl}}`
        },
        {
          id: 'integration-tests',
          name: 'Integration Tests',
          agentName: 'tester',
          instruction: `Write integration tests for: {{implementation}}`
        }
      ],
      parallel: false
    }
  ]
};

export const CODE_REVIEW_WORKFLOW: Workflow = {
  id: 'code-review',
  name: 'Comprehensive Code Review',
  description: 'Multi-level code review with security, performance, and best practices checks.',
  type: 'hierarchical',
  steps: [
    {
      id: 'initial-review',
      name: 'Initial Code Review',
      agentName: 'reviewer',
      instruction: `Review the following code for correctness, readability, and maintainability.
Code: {{input}}`,
      subSteps: [
        {
          id: 'syntax-check',
          name: 'Syntax Check',
          agentName: 'reviewer',
          instruction: `Check for syntax errors and code style issues in: {{input}}`
        },
        {
          id: 'logic-review',
          name: 'Logic Review',
          agentName: 'reviewer',
          instruction: `Review the business logic in: {{input}}`
        }
      ],
      parallel: true
    },
    {
      id: 'security-review',
      name: 'Security Review',
      agentName: 'security-expert',
      instruction: `Review for security vulnerabilities.
Code: {{input}}`,
      subSteps: [
        {
          id: 'vuln-scan',
          name: 'Vulnerability Scan',
          agentName: 'security-expert',
          instruction: `Scan for common vulnerabilities (SQL injection, XSS, etc.) in: {{input}}`
        },
        {
          id: 'auth-review',
          name: 'Authentication Review',
          agentName: 'security-expert',
          instruction: `Review authentication and authorization in: {{input}}`
        }
      ],
      parallel: true
    },
    {
      id: 'optimization',
      name: 'Performance Review',
      agentName: 'performance-expert',
      instruction: `Review for performance issues.
Code: {{initial-review}}`,
      subSteps: [
        {
          id: 'algo-review',
          name: 'Algorithm Review',
          agentName: 'performance-expert',
          instruction: `Review algorithms and data structures in: {{input}}`
        },
        {
          id: 'resource-review',
          name: 'Resource Usage Review',
          agentName: 'performance-expert',
          instruction: `Review memory and CPU usage in: {{input}}`
        }
      ],
      parallel: false
    }
  ]
};
