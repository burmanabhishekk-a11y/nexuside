
import { Agent, AgentTask, AgentExecutionResult, AgentStatus } from '../../../shared/types/agent.types';
import { AIEngine } from '../engine';
import { Tool, ToolRegistry } from './tools';
import { v4 as uuidv4 } from 'uuid';

export abstract class BaseAgent implements Agent {
  id: string;
  name: string;
  role: any;
  description: string;
  status: AgentStatus = 'idle';
  capabilities: any[] = [];
  createdAt: Date = new Date();
  taskHistory: any[] = [];
  memory: any[] = [];
  
  // Configuration
  model: { id: string; provider: any };
  systemPrompt: string;
  tools: string[]; // Tool names
  maxTokens: number = 4096;
  temperature: number = 0.7;

  protected aiEngine: AIEngine;
  protected toolRegistry: ToolRegistry;

  constructor(
    config: {
      name: string;
      role: any;
      description: string;
      model?: { id: string; provider: any };
      systemPrompt: string;
      tools?: string[];
    },
    aiEngine: AIEngine,
    toolRegistry: ToolRegistry
  ) {
    this.id = uuidv4();
    this.name = config.name;
    this.role = config.role;
    this.description = config.description;
    this.systemPrompt = config.systemPrompt;
    this.model = config.model || { id: 'gpt-4', provider: 'openai' };
    this.tools = config.tools || [];
    this.aiEngine = aiEngine;
    this.toolRegistry = toolRegistry;
  }

  /**
   * Main execution loop for the agent (ReAct pattern)
   */
  async run(task: AgentTask): Promise<AgentExecutionResult> {
    this.status = 'working';
    const startTime = Date.now();
    const toolCalls: string[] = [];

    try {
      // 1. Prepare context and history
      let messages: any[] = [
        { role: 'system', content: this.buildSystemPrompt() },
        { role: 'user', content: this.buildTaskPrompt(task) }
      ];

      // 2. Loop for reasoning and tool execution
      const maxTurns = 10;
      let turn = 0;
      let finalResult = '';

      while (turn < maxTurns) {
        turn++;
        console.log(`[${this.name}] Turn ${turn}`);

        // Call AI
        const response = await this.callAI(messages);
        const content = response.content;
        
        messages.push({ role: 'assistant', content });

        // Check for tool calls
        // For now, we use a simple regex or JSON parsing if the model is instructed to output JSON.
        // Let's assume the model outputs a specific BLOCK for tool calls.
        // Format: 
        // Thought: ...
        // Action: tool_name
        // Action Input: { ... }
        
        const toolCall = this.parseToolCall(content);

        if (toolCall) {
          console.log(`[${this.name}] Executing tool: ${toolCall.name}`);
          toolCalls.push(toolCall.name);
          
          try {
            const tool = this.toolRegistry.get(toolCall.name);
            if (!tool) throw new Error(`Tool not found: ${toolCall.name}`);

            // Validation?
            
            const result = await tool.execute(toolCall.args);
            const resultStr = typeof result === 'string' ? result : JSON.stringify(result);

            messages.push({ 
              role: 'user', 
              content: `Tool Output (${toolCall.name}): ${resultStr}\n\nContinue with your thought process.` 
            });

          } catch (err: any) {
            console.error(`[${this.name}] Tool error:`, err);
            messages.push({ 
              role: 'user', 
              content: `Tool Error (${toolCall.name}): ${err.message}\n\nPlease analyze usage and try again or try different approach.` 
            });
          }
        } else {
          // No tool call detected, treat as final answer or intermediate thought
          // If it contains "Final Answer:", we are done.
          if (content.includes('Final Answer:')) {
            finalResult = content.split('Final Answer:')[1].trim();
            break;
          }
          
          // If no tool and no final answer, but we are just chatting?
          // We'll assumr if it doesn't try to act, it is the answer.
          finalResult = content;
          break;
        }
      }

      this.status = 'idle';
      return {
        agentId: this.id,
        taskId: task.id,
        success: true,
        result: finalResult,
        duration: Date.now() - startTime,
        toolCalls
      };

    } catch (error: any) {
      this.status = 'error';
      return {
        agentId: this.id,
        taskId: task.id,
        success: false,
        error: error.message,
        duration: Date.now() - startTime,
        toolCalls
      };
    }
  }

  private async callAI(messages: any[]) {
      const provider = this.aiEngine.getProvider(this.model.provider);
      if (!provider) {
          throw new Error(`Provider not found: ${this.model.provider}`);
      }
      return await provider.complete({
          messages,
          model: this.model.id,
          temperature: this.temperature,
          maxTokens: this.maxTokens
      });
  }

  private parseToolCall(content: string): { name: string; args: any } | null {
      // Regex for ReAct pattern
      // Action: tool_name
      // Action Input: {json}
      
      const actionMatch = content.match(/Action:\s*(\w+)/);
      const inputMatch = content.match(/Action Input:\s*(\{[\s\S]*?\})/);

      if (actionMatch && inputMatch) {
          try {
              return {
                  name: actionMatch[1],
                  args: JSON.parse(inputMatch[1])
              };
          } catch (e) {
              console.error('Failed to parse Action Input JSON');
          }
      }
      return null;
  }

  protected buildSystemPrompt(): string {
    const toolDefs = this.tools.map(name => {
        const tool = this.toolRegistry.get(name);
        return tool ? `- ${tool.name}: ${tool.description}\n  Schema: ${JSON.stringify(tool.schema)}` : '';
    }).join('\n');

    return `${this.systemPrompt}

You have access to the following tools:
${toolDefs}

Use the following format:
Thought: you should always think about what to do
Action: the action to take, should be one of [${this.tools.join(', ')}]
Action Input: the input to the action as a valid JSON object
Observation: the result of the action
... (this Thought/Action/Action Input/Observation can repeat N times)
Thought: I now know the final answer
Final Answer: the final answer to the original input task

Begin!`;
  }

  protected buildTaskPrompt(task: AgentTask): string {
    let prompt = `Task: ${task.description || task.input}`;
    
    if (task.context) {
        prompt += `\nContext: ${JSON.stringify(task.context)}`;
    }
    
    return prompt;
  }
}
