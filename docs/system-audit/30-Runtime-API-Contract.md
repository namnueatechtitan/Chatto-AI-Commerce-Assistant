# Runtime OpenAPI contract

?????: VERIFIED ? GET /api/docs-json; deployed contract, ?????????? Working Tree

```json
{
  "openapi": "3.0.0",
  "paths": {
    "/health": {
      "get": {
        "operationId": "HealthController_getHealth",
        "summary": "Health check endpoint",
        "parameters": [],
        "responses": {
          "200": {
            "description": ""
          }
        },
        "tags": [
          "health"
        ]
      }
    },
    "/auth/profile": {
      "get": {
        "operationId": "AuthController_profile",
        "summary": "Get the signed-in user from the session cookie",
        "parameters": [],
        "responses": {
          "200": {
            "description": ""
          }
        },
        "tags": [
          "auth"
        ]
      }
    },
    "/auth/logout": {
      "post": {
        "operationId": "AuthController_logout",
        "parameters": [],
        "responses": {
          "201": {
            "description": ""
          }
        },
        "tags": [
          "auth"
        ]
      }
    },
    "/auth/google": {
      "get": {
        "operationId": "AuthController_googleStart",
        "parameters": [],
        "responses": {
          "200": {
            "description": ""
          }
        },
        "tags": [
          "auth"
        ]
      }
    },
    "/auth/google/callback": {
      "get": {
        "operationId": "AuthController_googleCallback",
        "parameters": [],
        "responses": {
          "200": {
            "description": ""
          }
        },
        "tags": [
          "auth"
        ]
      }
    },
    "/auth/line": {
      "get": {
        "operationId": "AuthController_lineStart",
        "parameters": [],
        "responses": {
          "200": {
            "description": ""
          }
        },
        "tags": [
          "auth"
        ]
      }
    },
    "/auth/line/callback": {
      "get": {
        "operationId": "AuthController_lineCallback",
        "parameters": [],
        "responses": {
          "200": {
            "description": ""
          }
        },
        "tags": [
          "auth"
        ]
      }
    },
    "/merchants/{merchantId}/ai-settings": {
      "get": {
        "operationId": "MerchantAiSettingsController_read",
        "parameters": [
          {
            "name": "merchantId",
            "required": true,
            "in": "path",
            "schema": {
              "type": "string"
            }
          }
        ],
        "responses": {
          "200": {
            "description": ""
          }
        }
      },
      "patch": {
        "operationId": "MerchantAiSettingsController_update",
        "parameters": [
          {
            "name": "merchantId",
            "required": true,
            "in": "path",
            "schema": {
              "type": "string"
            }
          }
        ],
        "requestBody": {
          "required": true,
          "content": {
            "application/json": {
              "schema": {
                "$ref": "#/components/schemas/UpdateMerchantAiSettingsDto"
              }
            }
          }
        },
        "responses": {
          "200": {
            "description": ""
          }
        }
      }
    },
    "/merchants/{merchantId}/ai-settings/faqs": {
      "get": {
        "operationId": "MerchantAiSettingsController_faqs",
        "parameters": [
          {
            "name": "merchantId",
            "required": true,
            "in": "path",
            "schema": {
              "type": "string"
            }
          }
        ],
        "responses": {
          "200": {
            "description": ""
          }
        }
      },
      "patch": {
        "operationId": "MerchantAiSettingsController_updateFaqs",
        "parameters": [
          {
            "name": "merchantId",
            "required": true,
            "in": "path",
            "schema": {
              "type": "string"
            }
          }
        ],
        "requestBody": {
          "required": true,
          "content": {
            "application/json": {
              "schema": {
                "$ref": "#/components/schemas/UpdateAiFaqDto"
              }
            }
          }
        },
        "responses": {
          "200": {
            "description": ""
          }
        }
      }
    },
    "/merchants/{merchantId}/ai-settings/support": {
      "get": {
        "operationId": "MerchantAiSettingsController_support",
        "parameters": [
          {
            "name": "merchantId",
            "required": true,
            "in": "path",
            "schema": {
              "type": "string"
            }
          }
        ],
        "responses": {
          "200": {
            "description": ""
          }
        }
      }
    },
    "/merchants/{merchantId}/information/opening-status": {
      "get": {
        "operationId": "StoreInformationController_status",
        "parameters": [
          {
            "name": "merchantId",
            "required": true,
            "in": "path",
            "schema": {
              "type": "string"
            }
          }
        ],
        "responses": {
          "200": {
            "description": ""
          }
        }
      }
    },
    "/merchants/{merchantId}/information": {
      "get": {
        "operationId": "StoreInformationController_read",
        "parameters": [
          {
            "name": "merchantId",
            "required": true,
            "in": "path",
            "schema": {
              "type": "string"
            }
          }
        ],
        "responses": {
          "200": {
            "description": ""
          }
        }
      },
      "patch": {
        "operationId": "StoreInformationController_update",
        "parameters": [
          {
            "name": "merchantId",
            "required": true,
            "in": "path",
            "schema": {
              "type": "string"
            }
          }
        ],
        "requestBody": {
          "required": true,
          "content": {
            "application/json": {
              "schema": {
                "$ref": "#/components/schemas/UpdateStoreInformationDto"
              }
            }
          }
        },
        "responses": {
          "200": {
            "description": ""
          }
        }
      }
    },
    "/merchants/{merchantId}/staff": {
      "get": {
        "operationId": "StaffManagementController_list",
        "parameters": [
          {
            "name": "merchantId",
            "required": true,
            "in": "path",
            "schema": {
              "type": "string"
            }
          }
        ],
        "responses": {
          "200": {
            "description": ""
          }
        }
      }
    },
    "/merchants/{merchantId}/staff/invite": {
      "post": {
        "operationId": "StaffManagementController_invite",
        "parameters": [
          {
            "name": "merchantId",
            "required": true,
            "in": "path",
            "schema": {
              "type": "string"
            }
          }
        ],
        "responses": {
          "201": {
            "description": ""
          }
        }
      }
    },
    "/merchants/{merchantId}/staff/permissions": {
      "post": {
        "operationId": "StaffManagementController_permissions",
        "parameters": [
          {
            "name": "merchantId",
            "required": true,
            "in": "path",
            "schema": {
              "type": "string"
            }
          }
        ],
        "responses": {
          "201": {
            "description": ""
          }
        }
      }
    },
    "/merchants/{merchantId}/staff/{memberId}/remove": {
      "post": {
        "operationId": "StaffManagementController_remove",
        "parameters": [
          {
            "name": "merchantId",
            "required": true,
            "in": "path",
            "schema": {
              "type": "string"
            }
          },
          {
            "name": "memberId",
            "required": true,
            "in": "path",
            "schema": {
              "type": "string"
            }
          }
        ],
        "responses": {
          "201": {
            "description": ""
          }
        }
      }
    },
    "/merchants/{merchantId}/staff/{inviteId}/revoke": {
      "post": {
        "operationId": "StaffManagementController_revoke",
        "parameters": [
          {
            "name": "merchantId",
            "required": true,
            "in": "path",
            "schema": {
              "type": "string"
            }
          },
          {
            "name": "inviteId",
            "required": true,
            "in": "path",
            "schema": {
              "type": "string"
            }
          }
        ],
        "responses": {
          "201": {
            "description": ""
          }
        }
      }
    },
    "/merchants/staff-invitations/inspect": {
      "post": {
        "operationId": "StaffInvitationController_inspect",
        "parameters": [],
        "responses": {
          "201": {
            "description": ""
          }
        }
      }
    },
    "/merchants/staff-invitations/accept": {
      "post": {
        "operationId": "StaffInvitationController_accept",
        "parameters": [],
        "responses": {
          "201": {
            "description": ""
          }
        }
      }
    },
    "/merchants": {
      "get": {
        "operationId": "MerchantsController_list",
        "parameters": [],
        "responses": {
          "200": {
            "description": ""
          }
        },
        "tags": [
          "merchants"
        ]
      },
      "post": {
        "operationId": "MerchantsController_create",
        "parameters": [],
        "requestBody": {
          "required": true,
          "content": {
            "application/json": {
              "schema": {
                "$ref": "#/components/schemas/CreateMerchantDto"
              }
            }
          }
        },
        "responses": {
          "201": {
            "description": ""
          }
        },
        "tags": [
          "merchants"
        ]
      }
    },
    "/merchants/{merchantId}": {
      "get": {
        "operationId": "MerchantsController_detail",
        "parameters": [
          {
            "name": "merchantId",
            "required": true,
            "in": "path",
            "schema": {
              "type": "string"
            }
          }
        ],
        "responses": {
          "200": {
            "description": ""
          }
        },
        "tags": [
          "merchants"
        ]
      }
    },
    "/merchants/{merchantId}/ai-playground/readiness": {
      "get": {
        "operationId": "AiPlaygroundController_readiness",
        "parameters": [
          {
            "name": "merchantId",
            "required": true,
            "in": "path",
            "schema": {
              "type": "string"
            }
          }
        ],
        "responses": {
          "200": {
            "description": ""
          }
        }
      }
    },
    "/merchants/{merchantId}/ai-playground/sessions": {
      "post": {
        "operationId": "AiPlaygroundController_create",
        "parameters": [
          {
            "name": "merchantId",
            "required": true,
            "in": "path",
            "schema": {
              "type": "string"
            }
          }
        ],
        "responses": {
          "201": {
            "description": ""
          }
        }
      }
    },
    "/merchants/{merchantId}/ai-playground/sessions/{sessionId}": {
      "get": {
        "operationId": "AiPlaygroundController_read",
        "parameters": [
          {
            "name": "merchantId",
            "required": true,
            "in": "path",
            "schema": {
              "type": "string"
            }
          },
          {
            "name": "sessionId",
            "required": true,
            "in": "path",
            "schema": {
              "type": "string"
            }
          }
        ],
        "responses": {
          "200": {
            "description": ""
          }
        }
      }
    },
    "/merchants/{merchantId}/ai-playground/sessions/{sessionId}/reset": {
      "post": {
        "operationId": "AiPlaygroundController_reset",
        "parameters": [
          {
            "name": "merchantId",
            "required": true,
            "in": "path",
            "schema": {
              "type": "string"
            }
          },
          {
            "name": "sessionId",
            "required": true,
            "in": "path",
            "schema": {
              "type": "string"
            }
          }
        ],
        "responses": {
          "201": {
            "description": ""
          }
        }
      }
    },
    "/merchants/{merchantId}/ai-playground/sessions/{sessionId}/messages": {
      "post": {
        "operationId": "AiPlaygroundController_send",
        "parameters": [
          {
            "name": "merchantId",
            "required": true,
            "in": "path",
            "schema": {
              "type": "string"
            }
          },
          {
            "name": "sessionId",
            "required": true,
            "in": "path",
            "schema": {
              "type": "string"
            }
          }
        ],
        "requestBody": {
          "required": true,
          "content": {
            "application/json": {
              "schema": {
                "$ref": "#/components/schemas/PlaygroundMessageDto"
              }
            }
          }
        },
        "responses": {
          "201": {
            "description": ""
          }
        }
      }
    },
    "/internal/ai/local/authorize": {
      "post": {
        "operationId": "InternalAiController_authorize",
        "parameters": [],
        "responses": {
          "200": {
            "description": ""
          }
        }
      }
    },
    "/internal/ai/local/version": {
      "post": {
        "operationId": "InternalAiController_version",
        "parameters": [],
        "responses": {
          "200": {
            "description": ""
          }
        }
      }
    },
    "/internal/ai/local/snapshot": {
      "post": {
        "operationId": "InternalAiController_snapshot",
        "parameters": [],
        "responses": {
          "200": {
            "description": ""
          }
        }
      }
    },
    "/internal/ai/local/query": {
      "post": {
        "operationId": "InternalAiController_query",
        "parameters": [],
        "responses": {
          "200": {
            "description": ""
          }
        }
      }
    },
    "/users": {
      "get": {
        "operationId": "PlaceholderResourceController_findAll",
        "summary": "List users",
        "parameters": [],
        "responses": {
          "200": {
            "description": ""
          }
        },
        "tags": [
          "users"
        ]
      },
      "post": {
        "operationId": "PlaceholderResourceController_create",
        "summary": "Create users",
        "parameters": [],
        "responses": {
          "201": {
            "description": ""
          }
        },
        "tags": [
          "users"
        ]
      }
    },
    "/users/{id}": {
      "get": {
        "operationId": "PlaceholderResourceController_findOne",
        "summary": "Get users by id",
        "parameters": [
          {
            "name": "id",
            "required": true,
            "in": "path",
            "schema": {
              "type": "string"
            }
          }
        ],
        "responses": {
          "200": {
            "description": ""
          }
        },
        "tags": [
          "users"
        ]
      },
      "patch": {
        "operationId": "PlaceholderResourceController_update",
        "summary": "Update users",
        "parameters": [
          {
            "name": "id",
            "required": true,
            "in": "path",
            "schema": {
              "type": "string"
            }
          }
        ],
        "responses": {
          "200": {
            "description": ""
          }
        },
        "tags": [
          "users"
        ]
      },
      "delete": {
        "operationId": "PlaceholderResourceController_remove",
        "summary": "Delete users",
        "parameters": [
          {
            "name": "id",
            "required": true,
            "in": "path",
            "schema": {
              "type": "string"
            }
          }
        ],
        "responses": {
          "200": {
            "description": ""
          }
        },
        "tags": [
          "users"
        ]
      }
    },
    "/onboarding/status": {
      "get": {
        "operationId": "OnboardingController_status",
        "summary": "Derive onboarding progress for an authenticated merchant member",
        "parameters": [],
        "responses": {
          "200": {
            "description": ""
          }
        },
        "tags": [
          "onboarding"
        ]
      }
    },
    "/onboarding/store": {
      "post": {
        "operationId": "OnboardingController_createStore",
        "summary": "Atomically create the first store with required information and optional FAQs; retry by requestId",
        "parameters": [],
        "requestBody": {
          "required": true,
          "content": {
            "application/json": {
              "schema": {
                "$ref": "#/components/schemas/CreateOnboardingStoreDto"
              }
            }
          }
        },
        "responses": {
          "201": {
            "description": ""
          }
        },
        "tags": [
          "onboarding"
        ]
      }
    },
    "/merchants/{merchantId}/line-channel/profile": {
      "get": {
        "operationId": "MerchantLineController_profile",
        "parameters": [
          {
            "name": "merchantId",
            "required": true,
            "in": "path",
            "schema": {
              "type": "string"
            }
          }
        ],
        "responses": {
          "200": {
            "description": ""
          }
        }
      }
    },
    "/merchants/{merchantId}/line-channel": {
      "get": {
        "operationId": "MerchantLineController_read",
        "parameters": [
          {
            "name": "merchantId",
            "required": true,
            "in": "path",
            "schema": {
              "type": "string"
            }
          }
        ],
        "responses": {
          "200": {
            "description": ""
          }
        }
      },
      "put": {
        "operationId": "MerchantLineController_configure",
        "parameters": [
          {
            "name": "merchantId",
            "required": true,
            "in": "path",
            "schema": {
              "type": "string"
            }
          }
        ],
        "requestBody": {
          "required": true,
          "content": {
            "application/json": {
              "schema": {
                "$ref": "#/components/schemas/ConfigureLineDto"
              }
            }
          }
        },
        "responses": {
          "200": {
            "description": ""
          }
        }
      }
    },
    "/merchants/{merchantId}/line-channel/{channelId}/verify": {
      "post": {
        "operationId": "MerchantLineController_verify",
        "parameters": [
          {
            "name": "merchantId",
            "required": true,
            "in": "path",
            "schema": {
              "type": "string"
            }
          },
          {
            "name": "channelId",
            "required": true,
            "in": "path",
            "schema": {
              "type": "string"
            }
          }
        ],
        "requestBody": {
          "required": true,
          "content": {
            "application/json": {
              "schema": {
                "$ref": "#/components/schemas/LineRevisionDto"
              }
            }
          }
        },
        "responses": {
          "201": {
            "description": ""
          }
        }
      }
    },
    "/merchants/{merchantId}/line-channel/{channelId}/disconnect": {
      "post": {
        "operationId": "MerchantLineController_disconnect",
        "parameters": [
          {
            "name": "merchantId",
            "required": true,
            "in": "path",
            "schema": {
              "type": "string"
            }
          },
          {
            "name": "channelId",
            "required": true,
            "in": "path",
            "schema": {
              "type": "string"
            }
          }
        ],
        "requestBody": {
          "required": true,
          "content": {
            "application/json": {
              "schema": {
                "$ref": "#/components/schemas/LineRevisionDto"
              }
            }
          }
        },
        "responses": {
          "201": {
            "description": ""
          }
        }
      }
    },
    "/merchants/{merchantId}/activation/readiness": {
      "get": {
        "operationId": "MerchantActivationController_read",
        "parameters": [
          {
            "name": "merchantId",
            "required": true,
            "in": "path",
            "schema": {
              "type": "string"
            }
          }
        ],
        "responses": {
          "200": {
            "description": ""
          }
        }
      }
    },
    "/merchants/{merchantId}/activation": {
      "post": {
        "operationId": "MerchantActivationController_activate",
        "parameters": [
          {
            "name": "merchantId",
            "required": true,
            "in": "path",
            "schema": {
              "type": "string"
            }
          }
        ],
        "requestBody": {
          "required": true,
          "content": {
            "application/json": {
              "schema": {
                "$ref": "#/components/schemas/ActivationCommandDto"
              }
            }
          }
        },
        "responses": {
          "200": {
            "description": ""
          }
        }
      },
      "delete": {
        "operationId": "MerchantActivationController_deactivate",
        "parameters": [
          {
            "name": "merchantId",
            "required": true,
            "in": "path",
            "schema": {
              "type": "string"
            }
          }
        ],
        "requestBody": {
          "required": true,
          "content": {
            "application/json": {
              "schema": {
                "$ref": "#/components/schemas/ActivationCommandDto"
              }
            }
          }
        },
        "responses": {
          "200": {
            "description": ""
          }
        }
      }
    },
    "/merchants/{merchantId}/catalog-imports": {
      "get": {
        "operationId": "CatalogImportsController_list",
        "parameters": [
          {
            "name": "merchantId",
            "required": true,
            "in": "path",
            "schema": {
              "type": "string"
            }
          }
        ],
        "responses": {
          "200": {
            "description": ""
          }
        }
      },
      "post": {
        "operationId": "CatalogImportsController_upload",
        "parameters": [
          {
            "name": "merchantId",
            "required": true,
            "in": "path",
            "schema": {
              "type": "string"
            }
          }
        ],
        "responses": {
          "201": {
            "description": ""
          }
        }
      }
    },
    "/merchants/{merchantId}/catalog-imports/template/{format}": {
      "get": {
        "operationId": "CatalogImportsController_template",
        "parameters": [
          {
            "name": "merchantId",
            "required": true,
            "in": "path",
            "schema": {
              "type": "string"
            }
          },
          {
            "name": "format",
            "required": true,
            "in": "path",
            "schema": {
              "type": "string"
            }
          }
        ],
        "responses": {
          "200": {
            "description": ""
          }
        }
      }
    },
    "/merchants/{merchantId}/catalog-imports/{importId}": {
      "get": {
        "operationId": "CatalogImportsController_read",
        "parameters": [
          {
            "name": "merchantId",
            "required": true,
            "in": "path",
            "schema": {
              "type": "string"
            }
          },
          {
            "name": "importId",
            "required": true,
            "in": "path",
            "schema": {
              "type": "string"
            }
          }
        ],
        "responses": {
          "200": {
            "description": ""
          }
        }
      }
    },
    "/merchants/{merchantId}/catalog-imports/{importId}/confirm": {
      "post": {
        "operationId": "CatalogImportsController_confirm",
        "parameters": [
          {
            "name": "merchantId",
            "required": true,
            "in": "path",
            "schema": {
              "type": "string"
            }
          },
          {
            "name": "importId",
            "required": true,
            "in": "path",
            "schema": {
              "type": "string"
            }
          }
        ],
        "responses": {
          "201": {
            "description": ""
          }
        }
      }
    },
    "/merchants/{merchantId}/catalog-imports/{importId}/cancel": {
      "post": {
        "operationId": "CatalogImportsController_cancel",
        "parameters": [
          {
            "name": "merchantId",
            "required": true,
            "in": "path",
            "schema": {
              "type": "string"
            }
          },
          {
            "name": "importId",
            "required": true,
            "in": "path",
            "schema": {
              "type": "string"
            }
          }
        ],
        "responses": {
          "201": {
            "description": ""
          }
        }
      }
    },
    "/roles": {
      "get": {
        "operationId": "PlaceholderResourceController_findAll",
        "summary": "List roles",
        "parameters": [],
        "responses": {
          "200": {
            "description": ""
          }
        },
        "tags": [
          "roles"
        ]
      },
      "post": {
        "operationId": "PlaceholderResourceController_create",
        "summary": "Create roles",
        "parameters": [],
        "responses": {
          "201": {
            "description": ""
          }
        },
        "tags": [
          "roles"
        ]
      }
    },
    "/roles/{id}": {
      "get": {
        "operationId": "PlaceholderResourceController_findOne",
        "summary": "Get roles by id",
        "parameters": [
          {
            "name": "id",
            "required": true,
            "in": "path",
            "schema": {
              "type": "string"
            }
          }
        ],
        "responses": {
          "200": {
            "description": ""
          }
        },
        "tags": [
          "roles"
        ]
      },
      "patch": {
        "operationId": "PlaceholderResourceController_update",
        "summary": "Update roles",
        "parameters": [
          {
            "name": "id",
            "required": true,
            "in": "path",
            "schema": {
              "type": "string"
            }
          }
        ],
        "responses": {
          "200": {
            "description": ""
          }
        },
        "tags": [
          "roles"
        ]
      },
      "delete": {
        "operationId": "PlaceholderResourceController_remove",
        "summary": "Delete roles",
        "parameters": [
          {
            "name": "id",
            "required": true,
            "in": "path",
            "schema": {
              "type": "string"
            }
          }
        ],
        "responses": {
          "200": {
            "description": ""
          }
        },
        "tags": [
          "roles"
        ]
      }
    },
    "/permissions": {
      "get": {
        "operationId": "PlaceholderResourceController_findAll",
        "summary": "List permissions",
        "parameters": [],
        "responses": {
          "200": {
            "description": ""
          }
        },
        "tags": [
          "permissions"
        ]
      },
      "post": {
        "operationId": "PlaceholderResourceController_create",
        "summary": "Create permissions",
        "parameters": [],
        "responses": {
          "201": {
            "description": ""
          }
        },
        "tags": [
          "permissions"
        ]
      }
    },
    "/permissions/{id}": {
      "get": {
        "operationId": "PlaceholderResourceController_findOne",
        "summary": "Get permissions by id",
        "parameters": [
          {
            "name": "id",
            "required": true,
            "in": "path",
            "schema": {
              "type": "string"
            }
          }
        ],
        "responses": {
          "200": {
            "description": ""
          }
        },
        "tags": [
          "permissions"
        ]
      },
      "patch": {
        "operationId": "PlaceholderResourceController_update",
        "summary": "Update permissions",
        "parameters": [
          {
            "name": "id",
            "required": true,
            "in": "path",
            "schema": {
              "type": "string"
            }
          }
        ],
        "responses": {
          "200": {
            "description": ""
          }
        },
        "tags": [
          "permissions"
        ]
      },
      "delete": {
        "operationId": "PlaceholderResourceController_remove",
        "summary": "Delete permissions",
        "parameters": [
          {
            "name": "id",
            "required": true,
            "in": "path",
            "schema": {
              "type": "string"
            }
          }
        ],
        "responses": {
          "200": {
            "description": ""
          }
        },
        "tags": [
          "permissions"
        ]
      }
    },
    "/merchant-users": {
      "get": {
        "operationId": "PlaceholderResourceController_findAll",
        "summary": "List merchant-users",
        "parameters": [],
        "responses": {
          "200": {
            "description": ""
          }
        },
        "tags": [
          "merchant-users"
        ]
      },
      "post": {
        "operationId": "PlaceholderResourceController_create",
        "summary": "Create merchant-users",
        "parameters": [],
        "responses": {
          "201": {
            "description": ""
          }
        },
        "tags": [
          "merchant-users"
        ]
      }
    },
    "/merchant-users/{id}": {
      "get": {
        "operationId": "PlaceholderResourceController_findOne",
        "summary": "Get merchant-users by id",
        "parameters": [
          {
            "name": "id",
            "required": true,
            "in": "path",
            "schema": {
              "type": "string"
            }
          }
        ],
        "responses": {
          "200": {
            "description": ""
          }
        },
        "tags": [
          "merchant-users"
        ]
      },
      "patch": {
        "operationId": "PlaceholderResourceController_update",
        "summary": "Update merchant-users",
        "parameters": [
          {
            "name": "id",
            "required": true,
            "in": "path",
            "schema": {
              "type": "string"
            }
          }
        ],
        "responses": {
          "200": {
            "description": ""
          }
        },
        "tags": [
          "merchant-users"
        ]
      },
      "delete": {
        "operationId": "PlaceholderResourceController_remove",
        "summary": "Delete merchant-users",
        "parameters": [
          {
            "name": "id",
            "required": true,
            "in": "path",
            "schema": {
              "type": "string"
            }
          }
        ],
        "responses": {
          "200": {
            "description": ""
          }
        },
        "tags": [
          "merchant-users"
        ]
      }
    },
    "/platforms": {
      "get": {
        "operationId": "PlaceholderResourceController_findAll",
        "summary": "List platforms",
        "parameters": [],
        "responses": {
          "200": {
            "description": ""
          }
        },
        "tags": [
          "platforms"
        ]
      },
      "post": {
        "operationId": "PlaceholderResourceController_create",
        "summary": "Create platforms",
        "parameters": [],
        "responses": {
          "201": {
            "description": ""
          }
        },
        "tags": [
          "platforms"
        ]
      }
    },
    "/platforms/{id}": {
      "get": {
        "operationId": "PlaceholderResourceController_findOne",
        "summary": "Get platforms by id",
        "parameters": [
          {
            "name": "id",
            "required": true,
            "in": "path",
            "schema": {
              "type": "string"
            }
          }
        ],
        "responses": {
          "200": {
            "description": ""
          }
        },
        "tags": [
          "platforms"
        ]
      },
      "patch": {
        "operationId": "PlaceholderResourceController_update",
        "summary": "Update platforms",
        "parameters": [
          {
            "name": "id",
            "required": true,
            "in": "path",
            "schema": {
              "type": "string"
            }
          }
        ],
        "responses": {
          "200": {
            "description": ""
          }
        },
        "tags": [
          "platforms"
        ]
      },
      "delete": {
        "operationId": "PlaceholderResourceController_remove",
        "summary": "Delete platforms",
        "parameters": [
          {
            "name": "id",
            "required": true,
            "in": "path",
            "schema": {
              "type": "string"
            }
          }
        ],
        "responses": {
          "200": {
            "description": ""
          }
        },
        "tags": [
          "platforms"
        ]
      }
    },
    "/channels": {
      "get": {
        "operationId": "PlaceholderResourceController_findAll",
        "summary": "List channels",
        "parameters": [],
        "responses": {
          "200": {
            "description": ""
          }
        },
        "tags": [
          "channels"
        ]
      },
      "post": {
        "operationId": "PlaceholderResourceController_create",
        "summary": "Create channels",
        "parameters": [],
        "responses": {
          "201": {
            "description": ""
          }
        },
        "tags": [
          "channels"
        ]
      }
    },
    "/channels/{id}": {
      "get": {
        "operationId": "PlaceholderResourceController_findOne",
        "summary": "Get channels by id",
        "parameters": [
          {
            "name": "id",
            "required": true,
            "in": "path",
            "schema": {
              "type": "string"
            }
          }
        ],
        "responses": {
          "200": {
            "description": ""
          }
        },
        "tags": [
          "channels"
        ]
      },
      "patch": {
        "operationId": "PlaceholderResourceController_update",
        "summary": "Update channels",
        "parameters": [
          {
            "name": "id",
            "required": true,
            "in": "path",
            "schema": {
              "type": "string"
            }
          }
        ],
        "responses": {
          "200": {
            "description": ""
          }
        },
        "tags": [
          "channels"
        ]
      },
      "delete": {
        "operationId": "PlaceholderResourceController_remove",
        "summary": "Delete channels",
        "parameters": [
          {
            "name": "id",
            "required": true,
            "in": "path",
            "schema": {
              "type": "string"
            }
          }
        ],
        "responses": {
          "200": {
            "description": ""
          }
        },
        "tags": [
          "channels"
        ]
      }
    },
    "/line-webhook-events": {
      "get": {
        "operationId": "PlaceholderResourceController_findAll",
        "summary": "List line-webhook-events",
        "parameters": [],
        "responses": {
          "200": {
            "description": ""
          }
        },
        "tags": [
          "line-webhook-events"
        ]
      },
      "post": {
        "operationId": "PlaceholderResourceController_create",
        "summary": "Create line-webhook-events",
        "parameters": [],
        "responses": {
          "201": {
            "description": ""
          }
        },
        "tags": [
          "line-webhook-events"
        ]
      }
    },
    "/line-webhook-events/{id}": {
      "get": {
        "operationId": "PlaceholderResourceController_findOne",
        "summary": "Get line-webhook-events by id",
        "parameters": [
          {
            "name": "id",
            "required": true,
            "in": "path",
            "schema": {
              "type": "string"
            }
          }
        ],
        "responses": {
          "200": {
            "description": ""
          }
        },
        "tags": [
          "line-webhook-events"
        ]
      },
      "patch": {
        "operationId": "PlaceholderResourceController_update",
        "summary": "Update line-webhook-events",
        "parameters": [
          {
            "name": "id",
            "required": true,
            "in": "path",
            "schema": {
              "type": "string"
            }
          }
        ],
        "responses": {
          "200": {
            "description": ""
          }
        },
        "tags": [
          "line-webhook-events"
        ]
      },
      "delete": {
        "operationId": "PlaceholderResourceController_remove",
        "summary": "Delete line-webhook-events",
        "parameters": [
          {
            "name": "id",
            "required": true,
            "in": "path",
            "schema": {
              "type": "string"
            }
          }
        ],
        "responses": {
          "200": {
            "description": ""
          }
        },
        "tags": [
          "line-webhook-events"
        ]
      }
    },
    "/webhooks/line": {
      "post": {
        "operationId": "LineWebhooksController_handleLineWebhook",
        "summary": "Receive LINE Messaging API webhooks",
        "parameters": [],
        "responses": {
          "200": {
            "description": ""
          }
        },
        "tags": [
          "webhooks"
        ]
      }
    },
    "/webhooks/line/{channelId}": {
      "post": {
        "operationId": "LineWebhooksController_receive",
        "summary": "Receive a signed webhook for a verified merchant LINE channel",
        "parameters": [
          {
            "name": "channelId",
            "required": true,
            "in": "path",
            "schema": {
              "type": "string"
            }
          }
        ],
        "responses": {
          "200": {
            "description": ""
          }
        },
        "tags": [
          "webhooks"
        ]
      }
    },
    "/products": {
      "get": {
        "operationId": "PlaceholderResourceController_findAll",
        "summary": "List products",
        "parameters": [],
        "responses": {
          "200": {
            "description": ""
          }
        },
        "tags": [
          "products"
        ]
      },
      "post": {
        "operationId": "PlaceholderResourceController_create",
        "summary": "Create products",
        "parameters": [],
        "responses": {
          "201": {
            "description": ""
          }
        },
        "tags": [
          "products"
        ]
      }
    },
    "/products/{id}": {
      "get": {
        "operationId": "PlaceholderResourceController_findOne",
        "summary": "Get products by id",
        "parameters": [
          {
            "name": "id",
            "required": true,
            "in": "path",
            "schema": {
              "type": "string"
            }
          }
        ],
        "responses": {
          "200": {
            "description": ""
          }
        },
        "tags": [
          "products"
        ]
      },
      "patch": {
        "operationId": "PlaceholderResourceController_update",
        "summary": "Update products",
        "parameters": [
          {
            "name": "id",
            "required": true,
            "in": "path",
            "schema": {
              "type": "string"
            }
          }
        ],
        "responses": {
          "200": {
            "description": ""
          }
        },
        "tags": [
          "products"
        ]
      },
      "delete": {
        "operationId": "PlaceholderResourceController_remove",
        "summary": "Delete products",
        "parameters": [
          {
            "name": "id",
            "required": true,
            "in": "path",
            "schema": {
              "type": "string"
            }
          }
        ],
        "responses": {
          "200": {
            "description": ""
          }
        },
        "tags": [
          "products"
        ]
      }
    },
    "/product-variants": {
      "get": {
        "operationId": "PlaceholderResourceController_findAll",
        "summary": "List product-variants",
        "parameters": [],
        "responses": {
          "200": {
            "description": ""
          }
        },
        "tags": [
          "product-variants"
        ]
      },
      "post": {
        "operationId": "PlaceholderResourceController_create",
        "summary": "Create product-variants",
        "parameters": [],
        "responses": {
          "201": {
            "description": ""
          }
        },
        "tags": [
          "product-variants"
        ]
      }
    },
    "/product-variants/{id}": {
      "get": {
        "operationId": "PlaceholderResourceController_findOne",
        "summary": "Get product-variants by id",
        "parameters": [
          {
            "name": "id",
            "required": true,
            "in": "path",
            "schema": {
              "type": "string"
            }
          }
        ],
        "responses": {
          "200": {
            "description": ""
          }
        },
        "tags": [
          "product-variants"
        ]
      },
      "patch": {
        "operationId": "PlaceholderResourceController_update",
        "summary": "Update product-variants",
        "parameters": [
          {
            "name": "id",
            "required": true,
            "in": "path",
            "schema": {
              "type": "string"
            }
          }
        ],
        "responses": {
          "200": {
            "description": ""
          }
        },
        "tags": [
          "product-variants"
        ]
      },
      "delete": {
        "operationId": "PlaceholderResourceController_remove",
        "summary": "Delete product-variants",
        "parameters": [
          {
            "name": "id",
            "required": true,
            "in": "path",
            "schema": {
              "type": "string"
            }
          }
        ],
        "responses": {
          "200": {
            "description": ""
          }
        },
        "tags": [
          "product-variants"
        ]
      }
    },
    "/product-images": {
      "get": {
        "operationId": "PlaceholderResourceController_findAll",
        "summary": "List product-images",
        "parameters": [],
        "responses": {
          "200": {
            "description": ""
          }
        },
        "tags": [
          "product-images"
        ]
      },
      "post": {
        "operationId": "PlaceholderResourceController_create",
        "summary": "Create product-images",
        "parameters": [],
        "responses": {
          "201": {
            "description": ""
          }
        },
        "tags": [
          "product-images"
        ]
      }
    },
    "/product-images/{id}": {
      "get": {
        "operationId": "PlaceholderResourceController_findOne",
        "summary": "Get product-images by id",
        "parameters": [
          {
            "name": "id",
            "required": true,
            "in": "path",
            "schema": {
              "type": "string"
            }
          }
        ],
        "responses": {
          "200": {
            "description": ""
          }
        },
        "tags": [
          "product-images"
        ]
      },
      "patch": {
        "operationId": "PlaceholderResourceController_update",
        "summary": "Update product-images",
        "parameters": [
          {
            "name": "id",
            "required": true,
            "in": "path",
            "schema": {
              "type": "string"
            }
          }
        ],
        "responses": {
          "200": {
            "description": ""
          }
        },
        "tags": [
          "product-images"
        ]
      },
      "delete": {
        "operationId": "PlaceholderResourceController_remove",
        "summary": "Delete product-images",
        "parameters": [
          {
            "name": "id",
            "required": true,
            "in": "path",
            "schema": {
              "type": "string"
            }
          }
        ],
        "responses": {
          "200": {
            "description": ""
          }
        },
        "tags": [
          "product-images"
        ]
      }
    },
    "/knowledge-base-documents": {
      "get": {
        "operationId": "PlaceholderResourceController_findAll",
        "summary": "List knowledge-base-documents",
        "parameters": [],
        "responses": {
          "200": {
            "description": ""
          }
        },
        "tags": [
          "knowledge-base-documents"
        ]
      },
      "post": {
        "operationId": "PlaceholderResourceController_create",
        "summary": "Create knowledge-base-documents",
        "parameters": [],
        "responses": {
          "201": {
            "description": ""
          }
        },
        "tags": [
          "knowledge-base-documents"
        ]
      }
    },
    "/knowledge-base-documents/{id}": {
      "get": {
        "operationId": "PlaceholderResourceController_findOne",
        "summary": "Get knowledge-base-documents by id",
        "parameters": [
          {
            "name": "id",
            "required": true,
            "in": "path",
            "schema": {
              "type": "string"
            }
          }
        ],
        "responses": {
          "200": {
            "description": ""
          }
        },
        "tags": [
          "knowledge-base-documents"
        ]
      },
      "patch": {
        "operationId": "PlaceholderResourceController_update",
        "summary": "Update knowledge-base-documents",
        "parameters": [
          {
            "name": "id",
            "required": true,
            "in": "path",
            "schema": {
              "type": "string"
            }
          }
        ],
        "responses": {
          "200": {
            "description": ""
          }
        },
        "tags": [
          "knowledge-base-documents"
        ]
      },
      "delete": {
        "operationId": "PlaceholderResourceController_remove",
        "summary": "Delete knowledge-base-documents",
        "parameters": [
          {
            "name": "id",
            "required": true,
            "in": "path",
            "schema": {
              "type": "string"
            }
          }
        ],
        "responses": {
          "200": {
            "description": ""
          }
        },
        "tags": [
          "knowledge-base-documents"
        ]
      }
    },
    "/vector-documents": {
      "get": {
        "operationId": "PlaceholderResourceController_findAll",
        "summary": "List vector-documents",
        "parameters": [],
        "responses": {
          "200": {
            "description": ""
          }
        },
        "tags": [
          "vector-documents"
        ]
      },
      "post": {
        "operationId": "PlaceholderResourceController_create",
        "summary": "Create vector-documents",
        "parameters": [],
        "responses": {
          "201": {
            "description": ""
          }
        },
        "tags": [
          "vector-documents"
        ]
      }
    },
    "/vector-documents/{id}": {
      "get": {
        "operationId": "PlaceholderResourceController_findOne",
        "summary": "Get vector-documents by id",
        "parameters": [
          {
            "name": "id",
            "required": true,
            "in": "path",
            "schema": {
              "type": "string"
            }
          }
        ],
        "responses": {
          "200": {
            "description": ""
          }
        },
        "tags": [
          "vector-documents"
        ]
      },
      "patch": {
        "operationId": "PlaceholderResourceController_update",
        "summary": "Update vector-documents",
        "parameters": [
          {
            "name": "id",
            "required": true,
            "in": "path",
            "schema": {
              "type": "string"
            }
          }
        ],
        "responses": {
          "200": {
            "description": ""
          }
        },
        "tags": [
          "vector-documents"
        ]
      },
      "delete": {
        "operationId": "PlaceholderResourceController_remove",
        "summary": "Delete vector-documents",
        "parameters": [
          {
            "name": "id",
            "required": true,
            "in": "path",
            "schema": {
              "type": "string"
            }
          }
        ],
        "responses": {
          "200": {
            "description": ""
          }
        },
        "tags": [
          "vector-documents"
        ]
      }
    },
    "/customers": {
      "get": {
        "operationId": "PlaceholderResourceController_findAll",
        "summary": "List customers",
        "parameters": [],
        "responses": {
          "200": {
            "description": ""
          }
        },
        "tags": [
          "customers"
        ]
      },
      "post": {
        "operationId": "PlaceholderResourceController_create",
        "summary": "Create customers",
        "parameters": [],
        "responses": {
          "201": {
            "description": ""
          }
        },
        "tags": [
          "customers"
        ]
      }
    },
    "/customers/{id}": {
      "get": {
        "operationId": "PlaceholderResourceController_findOne",
        "summary": "Get customers by id",
        "parameters": [
          {
            "name": "id",
            "required": true,
            "in": "path",
            "schema": {
              "type": "string"
            }
          }
        ],
        "responses": {
          "200": {
            "description": ""
          }
        },
        "tags": [
          "customers"
        ]
      },
      "patch": {
        "operationId": "PlaceholderResourceController_update",
        "summary": "Update customers",
        "parameters": [
          {
            "name": "id",
            "required": true,
            "in": "path",
            "schema": {
              "type": "string"
            }
          }
        ],
        "responses": {
          "200": {
            "description": ""
          }
        },
        "tags": [
          "customers"
        ]
      },
      "delete": {
        "operationId": "PlaceholderResourceController_remove",
        "summary": "Delete customers",
        "parameters": [
          {
            "name": "id",
            "required": true,
            "in": "path",
            "schema": {
              "type": "string"
            }
          }
        ],
        "responses": {
          "200": {
            "description": ""
          }
        },
        "tags": [
          "customers"
        ]
      }
    },
    "/conversations": {
      "get": {
        "operationId": "ConversationsController_list",
        "summary": "List canonical LINE inbox rooms for an authenticated merchant member",
        "parameters": [],
        "responses": {
          "200": {
            "description": ""
          }
        },
        "tags": [
          "conversations"
        ]
      }
    },
    "/conversations/{conversationId}/messages": {
      "get": {
        "operationId": "ConversationsController_history",
        "summary": "Read stored history across a canonical room and its historical threads",
        "parameters": [],
        "responses": {
          "200": {
            "description": ""
          }
        },
        "tags": [
          "conversations"
        ]
      }
    },
    "/conversations/messages/latest": {
      "get": {
        "operationId": "ConversationsController_findLatestMessages",
        "summary": "List latest customer messages for an authenticated merchant member",
        "parameters": [
          {
            "name": "merchantId",
            "required": true,
            "in": "query",
            "schema": {
              "type": "string",
              "format": "uuid"
            }
          }
        ],
        "responses": {
          "200": {
            "description": "Latest customer LINE messages ordered by createdAt descending",
            "content": {
              "application/json": {
                "schema": {
                  "type": "array",
                  "items": {
                    "$ref": "#/components/schemas/LatestMessageDto"
                  }
                }
              }
            }
          }
        },
        "tags": [
          "conversations"
        ]
      }
    },
    "/conversations/management/stats": {
      "get": {
        "operationId": "ConversationManagementController_stats",
        "parameters": [
          {
            "name": "merchantId",
            "required": true,
            "in": "query",
            "schema": {
              "type": "string"
            }
          }
        ],
        "responses": {
          "200": {
            "description": ""
          }
        }
      }
    },
    "/conversations/management/issues": {
      "get": {
        "operationId": "ConversationManagementController_issues",
        "parameters": [],
        "responses": {
          "200": {
            "description": ""
          }
        }
      }
    },
    "/conversations/management/{conversationId}": {
      "get": {
        "operationId": "ConversationManagementController_detail",
        "parameters": [
          {
            "name": "merchantId",
            "required": true,
            "in": "query",
            "schema": {
              "type": "string"
            }
          },
          {
            "name": "conversationId",
            "required": true,
            "in": "path",
            "schema": {
              "type": "string"
            }
          },
          {
            "name": "issueId",
            "required": true,
            "in": "query",
            "schema": {
              "type": "string"
            }
          }
        ],
        "responses": {
          "200": {
            "description": ""
          }
        }
      }
    },
    "/conversations/management/{conversationId}/{action}": {
      "post": {
        "operationId": "ConversationManagementController_change",
        "parameters": [
          {
            "name": "merchantId",
            "required": true,
            "in": "query",
            "schema": {
              "type": "string"
            }
          },
          {
            "name": "conversationId",
            "required": true,
            "in": "path",
            "schema": {
              "type": "string"
            }
          },
          {
            "name": "action",
            "required": true,
            "in": "path",
            "schema": {
              "type": "string"
            }
          }
        ],
        "responses": {
          "201": {
            "description": ""
          }
        }
      }
    },
    "/messages": {
      "get": {
        "operationId": "PlaceholderResourceController_findAll",
        "summary": "List messages",
        "parameters": [],
        "responses": {
          "200": {
            "description": ""
          }
        },
        "tags": [
          "messages"
        ]
      },
      "post": {
        "operationId": "PlaceholderResourceController_create",
        "summary": "Create messages",
        "parameters": [],
        "responses": {
          "201": {
            "description": ""
          }
        },
        "tags": [
          "messages"
        ]
      }
    },
    "/messages/{id}": {
      "get": {
        "operationId": "PlaceholderResourceController_findOne",
        "summary": "Get messages by id",
        "parameters": [
          {
            "name": "id",
            "required": true,
            "in": "path",
            "schema": {
              "type": "string"
            }
          }
        ],
        "responses": {
          "200": {
            "description": ""
          }
        },
        "tags": [
          "messages"
        ]
      },
      "patch": {
        "operationId": "PlaceholderResourceController_update",
        "summary": "Update messages",
        "parameters": [
          {
            "name": "id",
            "required": true,
            "in": "path",
            "schema": {
              "type": "string"
            }
          }
        ],
        "responses": {
          "200": {
            "description": ""
          }
        },
        "tags": [
          "messages"
        ]
      },
      "delete": {
        "operationId": "PlaceholderResourceController_remove",
        "summary": "Delete messages",
        "parameters": [
          {
            "name": "id",
            "required": true,
            "in": "path",
            "schema": {
              "type": "string"
            }
          }
        ],
        "responses": {
          "200": {
            "description": ""
          }
        },
        "tags": [
          "messages"
        ]
      }
    },
    "/prompt-versions": {
      "get": {
        "operationId": "PlaceholderResourceController_findAll",
        "summary": "List prompt-versions",
        "parameters": [],
        "responses": {
          "200": {
            "description": ""
          }
        },
        "tags": [
          "prompt-versions"
        ]
      },
      "post": {
        "operationId": "PlaceholderResourceController_create",
        "summary": "Create prompt-versions",
        "parameters": [],
        "responses": {
          "201": {
            "description": ""
          }
        },
        "tags": [
          "prompt-versions"
        ]
      }
    },
    "/prompt-versions/{id}": {
      "get": {
        "operationId": "PlaceholderResourceController_findOne",
        "summary": "Get prompt-versions by id",
        "parameters": [
          {
            "name": "id",
            "required": true,
            "in": "path",
            "schema": {
              "type": "string"
            }
          }
        ],
        "responses": {
          "200": {
            "description": ""
          }
        },
        "tags": [
          "prompt-versions"
        ]
      },
      "patch": {
        "operationId": "PlaceholderResourceController_update",
        "summary": "Update prompt-versions",
        "parameters": [
          {
            "name": "id",
            "required": true,
            "in": "path",
            "schema": {
              "type": "string"
            }
          }
        ],
        "responses": {
          "200": {
            "description": ""
          }
        },
        "tags": [
          "prompt-versions"
        ]
      },
      "delete": {
        "operationId": "PlaceholderResourceController_remove",
        "summary": "Delete prompt-versions",
        "parameters": [
          {
            "name": "id",
            "required": true,
            "in": "path",
            "schema": {
              "type": "string"
            }
          }
        ],
        "responses": {
          "200": {
            "description": ""
          }
        },
        "tags": [
          "prompt-versions"
        ]
      }
    },
    "/ai-action-logs": {
      "get": {
        "operationId": "PlaceholderResourceController_findAll",
        "summary": "List ai-action-logs",
        "parameters": [],
        "responses": {
          "200": {
            "description": ""
          }
        },
        "tags": [
          "ai-action-logs"
        ]
      },
      "post": {
        "operationId": "PlaceholderResourceController_create",
        "summary": "Create ai-action-logs",
        "parameters": [],
        "responses": {
          "201": {
            "description": ""
          }
        },
        "tags": [
          "ai-action-logs"
        ]
      }
    },
    "/ai-action-logs/{id}": {
      "get": {
        "operationId": "PlaceholderResourceController_findOne",
        "summary": "Get ai-action-logs by id",
        "parameters": [
          {
            "name": "id",
            "required": true,
            "in": "path",
            "schema": {
              "type": "string"
            }
          }
        ],
        "responses": {
          "200": {
            "description": ""
          }
        },
        "tags": [
          "ai-action-logs"
        ]
      },
      "patch": {
        "operationId": "PlaceholderResourceController_update",
        "summary": "Update ai-action-logs",
        "parameters": [
          {
            "name": "id",
            "required": true,
            "in": "path",
            "schema": {
              "type": "string"
            }
          }
        ],
        "responses": {
          "200": {
            "description": ""
          }
        },
        "tags": [
          "ai-action-logs"
        ]
      },
      "delete": {
        "operationId": "PlaceholderResourceController_remove",
        "summary": "Delete ai-action-logs",
        "parameters": [
          {
            "name": "id",
            "required": true,
            "in": "path",
            "schema": {
              "type": "string"
            }
          }
        ],
        "responses": {
          "200": {
            "description": ""
          }
        },
        "tags": [
          "ai-action-logs"
        ]
      }
    },
    "/guardrail-events": {
      "get": {
        "operationId": "PlaceholderResourceController_findAll",
        "summary": "List guardrail-events",
        "parameters": [],
        "responses": {
          "200": {
            "description": ""
          }
        },
        "tags": [
          "guardrail-events"
        ]
      },
      "post": {
        "operationId": "PlaceholderResourceController_create",
        "summary": "Create guardrail-events",
        "parameters": [],
        "responses": {
          "201": {
            "description": ""
          }
        },
        "tags": [
          "guardrail-events"
        ]
      }
    },
    "/guardrail-events/{id}": {
      "get": {
        "operationId": "PlaceholderResourceController_findOne",
        "summary": "Get guardrail-events by id",
        "parameters": [
          {
            "name": "id",
            "required": true,
            "in": "path",
            "schema": {
              "type": "string"
            }
          }
        ],
        "responses": {
          "200": {
            "description": ""
          }
        },
        "tags": [
          "guardrail-events"
        ]
      },
      "patch": {
        "operationId": "PlaceholderResourceController_update",
        "summary": "Update guardrail-events",
        "parameters": [
          {
            "name": "id",
            "required": true,
            "in": "path",
            "schema": {
              "type": "string"
            }
          }
        ],
        "responses": {
          "200": {
            "description": ""
          }
        },
        "tags": [
          "guardrail-events"
        ]
      },
      "delete": {
        "operationId": "PlaceholderResourceController_remove",
        "summary": "Delete guardrail-events",
        "parameters": [
          {
            "name": "id",
            "required": true,
            "in": "path",
            "schema": {
              "type": "string"
            }
          }
        ],
        "responses": {
          "200": {
            "description": ""
          }
        },
        "tags": [
          "guardrail-events"
        ]
      }
    },
    "/customer-memories": {
      "get": {
        "operationId": "PlaceholderResourceController_findAll",
        "summary": "List customer-memories",
        "parameters": [],
        "responses": {
          "200": {
            "description": ""
          }
        },
        "tags": [
          "customer-memories"
        ]
      },
      "post": {
        "operationId": "PlaceholderResourceController_create",
        "summary": "Create customer-memories",
        "parameters": [],
        "responses": {
          "201": {
            "description": ""
          }
        },
        "tags": [
          "customer-memories"
        ]
      }
    },
    "/customer-memories/{id}": {
      "get": {
        "operationId": "PlaceholderResourceController_findOne",
        "summary": "Get customer-memories by id",
        "parameters": [
          {
            "name": "id",
            "required": true,
            "in": "path",
            "schema": {
              "type": "string"
            }
          }
        ],
        "responses": {
          "200": {
            "description": ""
          }
        },
        "tags": [
          "customer-memories"
        ]
      },
      "patch": {
        "operationId": "PlaceholderResourceController_update",
        "summary": "Update customer-memories",
        "parameters": [
          {
            "name": "id",
            "required": true,
            "in": "path",
            "schema": {
              "type": "string"
            }
          }
        ],
        "responses": {
          "200": {
            "description": ""
          }
        },
        "tags": [
          "customer-memories"
        ]
      },
      "delete": {
        "operationId": "PlaceholderResourceController_remove",
        "summary": "Delete customer-memories",
        "parameters": [
          {
            "name": "id",
            "required": true,
            "in": "path",
            "schema": {
              "type": "string"
            }
          }
        ],
        "responses": {
          "200": {
            "description": ""
          }
        },
        "tags": [
          "customer-memories"
        ]
      }
    },
    "/handover-tickets": {
      "get": {
        "operationId": "PlaceholderResourceController_findAll",
        "summary": "List handover-tickets",
        "parameters": [],
        "responses": {
          "200": {
            "description": ""
          }
        },
        "tags": [
          "handover-tickets"
        ]
      },
      "post": {
        "operationId": "PlaceholderResourceController_create",
        "summary": "Create handover-tickets",
        "parameters": [],
        "responses": {
          "201": {
            "description": ""
          }
        },
        "tags": [
          "handover-tickets"
        ]
      }
    },
    "/handover-tickets/{id}": {
      "get": {
        "operationId": "PlaceholderResourceController_findOne",
        "summary": "Get handover-tickets by id",
        "parameters": [
          {
            "name": "id",
            "required": true,
            "in": "path",
            "schema": {
              "type": "string"
            }
          }
        ],
        "responses": {
          "200": {
            "description": ""
          }
        },
        "tags": [
          "handover-tickets"
        ]
      },
      "patch": {
        "operationId": "PlaceholderResourceController_update",
        "summary": "Update handover-tickets",
        "parameters": [
          {
            "name": "id",
            "required": true,
            "in": "path",
            "schema": {
              "type": "string"
            }
          }
        ],
        "responses": {
          "200": {
            "description": ""
          }
        },
        "tags": [
          "handover-tickets"
        ]
      },
      "delete": {
        "operationId": "PlaceholderResourceController_remove",
        "summary": "Delete handover-tickets",
        "parameters": [
          {
            "name": "id",
            "required": true,
            "in": "path",
            "schema": {
              "type": "string"
            }
          }
        ],
        "responses": {
          "200": {
            "description": ""
          }
        },
        "tags": [
          "handover-tickets"
        ]
      }
    },
    "/handover-messages": {
      "get": {
        "operationId": "PlaceholderResourceController_findAll",
        "summary": "List handover-messages",
        "parameters": [],
        "responses": {
          "200": {
            "description": ""
          }
        },
        "tags": [
          "handover-messages"
        ]
      },
      "post": {
        "operationId": "PlaceholderResourceController_create",
        "summary": "Create handover-messages",
        "parameters": [],
        "responses": {
          "201": {
            "description": ""
          }
        },
        "tags": [
          "handover-messages"
        ]
      }
    },
    "/handover-messages/{id}": {
      "get": {
        "operationId": "PlaceholderResourceController_findOne",
        "summary": "Get handover-messages by id",
        "parameters": [
          {
            "name": "id",
            "required": true,
            "in": "path",
            "schema": {
              "type": "string"
            }
          }
        ],
        "responses": {
          "200": {
            "description": ""
          }
        },
        "tags": [
          "handover-messages"
        ]
      },
      "patch": {
        "operationId": "PlaceholderResourceController_update",
        "summary": "Update handover-messages",
        "parameters": [
          {
            "name": "id",
            "required": true,
            "in": "path",
            "schema": {
              "type": "string"
            }
          }
        ],
        "responses": {
          "200": {
            "description": ""
          }
        },
        "tags": [
          "handover-messages"
        ]
      },
      "delete": {
        "operationId": "PlaceholderResourceController_remove",
        "summary": "Delete handover-messages",
        "parameters": [
          {
            "name": "id",
            "required": true,
            "in": "path",
            "schema": {
              "type": "string"
            }
          }
        ],
        "responses": {
          "200": {
            "description": ""
          }
        },
        "tags": [
          "handover-messages"
        ]
      }
    },
    "/handover-assignments": {
      "get": {
        "operationId": "PlaceholderResourceController_findAll",
        "summary": "List handover-assignments",
        "parameters": [],
        "responses": {
          "200": {
            "description": ""
          }
        },
        "tags": [
          "handover-assignments"
        ]
      },
      "post": {
        "operationId": "PlaceholderResourceController_create",
        "summary": "Create handover-assignments",
        "parameters": [],
        "responses": {
          "201": {
            "description": ""
          }
        },
        "tags": [
          "handover-assignments"
        ]
      }
    },
    "/handover-assignments/{id}": {
      "get": {
        "operationId": "PlaceholderResourceController_findOne",
        "summary": "Get handover-assignments by id",
        "parameters": [
          {
            "name": "id",
            "required": true,
            "in": "path",
            "schema": {
              "type": "string"
            }
          }
        ],
        "responses": {
          "200": {
            "description": ""
          }
        },
        "tags": [
          "handover-assignments"
        ]
      },
      "patch": {
        "operationId": "PlaceholderResourceController_update",
        "summary": "Update handover-assignments",
        "parameters": [
          {
            "name": "id",
            "required": true,
            "in": "path",
            "schema": {
              "type": "string"
            }
          }
        ],
        "responses": {
          "200": {
            "description": ""
          }
        },
        "tags": [
          "handover-assignments"
        ]
      },
      "delete": {
        "operationId": "PlaceholderResourceController_remove",
        "summary": "Delete handover-assignments",
        "parameters": [
          {
            "name": "id",
            "required": true,
            "in": "path",
            "schema": {
              "type": "string"
            }
          }
        ],
        "responses": {
          "200": {
            "description": ""
          }
        },
        "tags": [
          "handover-assignments"
        ]
      }
    }
  },
  "info": {
    "title": "Chatto API",
    "description": "Phase 2 foundation API for Chatto",
    "version": "0.1.0",
    "contact": {}
  },
  "tags": [],
  "servers": [],
  "components": {
    "schemas": {
      "UpdateAiFaqDto": {
        "type": "object",
        "properties": {}
      },
      "UpdateMerchantAiSettingsDto": {
        "type": "object",
        "properties": {}
      },
      "UpdateStoreInformationDto": {
        "type": "object",
        "properties": {}
      },
      "CreateMerchantDto": {
        "type": "object",
        "properties": {}
      },
      "PlaygroundMessageDto": {
        "type": "object",
        "properties": {}
      },
      "CreateOnboardingStoreDto": {
        "type": "object",
        "properties": {}
      },
      "ConfigureLineDto": {
        "type": "object",
        "properties": {}
      },
      "LineRevisionDto": {
        "type": "object",
        "properties": {}
      },
      "ActivationCommandDto": {
        "type": "object",
        "properties": {}
      },
      "LatestMessageDto": {
        "type": "object",
        "properties": {
          "id": {
            "type": "string"
          },
          "customerName": {
            "type": "string"
          },
          "customerAvatar": {
            "type": "string"
          },
          "message": {
            "type": "string"
          },
          "timestamp": {
            "type": "string",
            "description": "ISO 8601 timestamp",
            "example": "2026-06-20T11:41:13.000Z"
          },
          "unread": {
            "type": "boolean"
          },
          "channel": {
            "type": "string",
            "enum": [
              "LINE"
            ],
            "example": "LINE"
          }
        },
        "required": [
          "id",
          "customerName",
          "message",
          "timestamp",
          "unread",
          "channel"
        ]
      }
    }
  }
}
```
