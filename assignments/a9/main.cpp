#include "Common.h"
#include "OpenGLCommon.h"
#include "OpenGLMarkerObjects.h"
#include "OpenGLBgEffect.h"
#include "OpenGLMesh.h"
#include "OpenGLViewer.h"
#include "OpenGLWindow.h"
#include "TinyObjLoader.h"
#include "OpenGLSkybox.h"
#include <algorithm>
#include <iostream>
#include <random>
#include <cmath>
#include <unordered_set>
#include <vector>
#include <string>

#ifndef __Main_cpp__
#define __Main_cpp__

#ifdef __APPLE__
#define CLOCKS_PER_SEC 100000
#endif

class MyDriver : public OpenGLViewer
{
    std::vector<OpenGLTriangleMesh *> mesh_object_array;
    OpenGLBgEffect *bgEffect = nullptr;
    OpenGLSkybox *skybox = nullptr;
    clock_t startTime;

public:
    virtual void Initialize()
    {
        draw_axes = false;
        startTime = clock();
        OpenGLViewer::Initialize();
    }

    virtual void Initialize_Data()
    {
        //// Load all the shaders you need for the scene 
        //// In the function call of Add_Shader_From_File(), we specify three names: 
        //// (1) vertex shader file name
        //// (2) fragment shader file name
        //// (3) shader name used in the shader library
        //// When we bind a shader to an object, we implement it as follows:
        //// object->Add_Shader_Program(OpenGLShaderLibrary::Get_Shader("shader_name"));
        //// Here "shader_name" needs to be one of the shader names you created previously with Add_Shader_From_File()

        OpenGLShaderLibrary::Instance()->Add_Shader_From_File("shaders/basic.vert", "shaders/basic.frag", "basic");
        OpenGLShaderLibrary::Instance()->Add_Shader_From_File("shaders/basic.vert", "shaders/environment.frag", "environment");
        OpenGLShaderLibrary::Instance()->Add_Shader_From_File("shaders/basic.vert", "shaders/glass.frag", "glass");
        OpenGLShaderLibrary::Instance()->Add_Shader_From_File("shaders/stars.vert", "shaders/stars.frag", "stars");
        OpenGLShaderLibrary::Instance()->Add_Shader_From_File("shaders/basic.vert", "shaders/alphablend.frag", "blend");
        OpenGLShaderLibrary::Instance()->Add_Shader_From_File("shaders/billboard.vert", "shaders/alphablend.frag", "billboard");
        OpenGLShaderLibrary::Instance()->Add_Shader_From_File("shaders/billboard.vert", "shaders/cloud.frag", "cloud");
        OpenGLShaderLibrary::Instance()->Add_Shader_From_File("shaders/terrain.vert", "shaders/terrain.frag", "terrain");
        OpenGLShaderLibrary::Instance()->Add_Shader_From_File("shaders/grass.vert", "shaders/grass.frag", "grass");
        OpenGLShaderLibrary::Instance()->Add_Shader_From_File("shaders/tree.vert", "shaders/tree_bark.frag", "tree_bark");
        OpenGLShaderLibrary::Instance()->Add_Shader_From_File("shaders/tree.vert", "shaders/tree_leaves.frag", "tree_leaves");

        OpenGLShaderLibrary::Instance()->Add_Shader_From_File("shaders/skybox.vert", "shaders/skybox.frag", "skybox");
        OpenGLShaderLibrary::Instance()->Add_Shader_From_File("shaders/bubble.vert", "shaders/bubble.frag", "bubble");

        //// Load all the textures you need for the scene
        //// In the function call of Add_Shader_From_File(), we specify two names:
        //// (1) the texture's file name
        //// (2) the texture used in the texture library
        //// When we bind a texture to an object, we implement it as follows:
        //// object->Add_Texture("tex_sampler", OpenGLTextureLibrary::Get_Texture("tex_name"));
        //// Here "tex_sampler" is the name of the texture sampler2D you used in your shader, and
        //// "tex_name" needs to be one of the texture names you created previously with Add_Texture_From_File()

        OpenGLTextureLibrary::Instance()->Add_Texture_From_File("tex/earth_color.png", "sphere_color");
        OpenGLTextureLibrary::Instance()->Add_Texture_From_File("tex/earth_normal.png", "sphere_normal");
        OpenGLTextureLibrary::Instance()->Add_Texture_From_File("tex/bunny_color.jpg", "bunny_color");
        OpenGLTextureLibrary::Instance()->Add_Texture_From_File("tex/bunny_normal.png", "bunny_normal");
        OpenGLTextureLibrary::Instance()->Add_Texture_From_File("tex/window.png", "window_color");
        OpenGLTextureLibrary::Instance()->Add_Texture_From_File("tex/buzz_color.png", "buzz_color");
        OpenGLTextureLibrary::Instance()->Add_Texture_From_File("tex/clownfish.png", "clownfish");
        OpenGLTextureLibrary::Instance()->Add_Texture_From_File("tex/bluetang.png", "bluetang");
        OpenGLTextureLibrary::Instance()->Add_Texture_From_File("tex/grass.png", "grass");
        OpenGLTextureLibrary::Instance()->Add_Texture_From_File("tex/cloudwide.png", "cloudwide");

        //// Add all the lights you need for the scene (no more than 4 lights)
        //// The four parameters are position, ambient, diffuse, and specular.
        //// The lights you declared here will be synchronized to all shaders in uniform lights.
        //// You may access these lights using lt[0].pos, lt[1].amb, lt[1].dif, etc.
        //// You can also create your own lights by directly declaring them in a shader without using Add_Light().
        //// Here we declared three default lights for you. Feel free to add/delete/change them at your will.

        // The sun: ~70 units away and ~26 degrees above the horizon, up-left behind the
        // starting camera (0, 0, 10). Vertical glass only shows a highlight when it reflects
        // the sun toward the viewer, which a nearly overhead sun can never do.
        opengl_window->Add_Light(Vector3f(-10, 50, 25), Vector3f(0.2, 0.2, 0.2), Vector3f(1, 1, 1), Vector3f(0.8, 0.8, 0.8));
        //opengl_window->Add_Light(Vector3f(0, 0, -5), Vector3f(0.1, 0.1, 0.1), Vector3f(0.9, 0.9, 0.9), Vector3f(0.5, 0.5, 0.5));
        //opengl_window->Add_Light(Vector3f(-5, 1, 3), Vector3f(0.1, 0.1, 0.1), Vector3f(0.9, 0.9, 0.9), Vector3f(0.5, 0.5, 0.5));

        //// Add the background / environment
        //// Here we provide you with four default options to create the background of your scene:
        //// (1) Gradient color (like A1 and A2; if you want a simple background, use this one)
        //// (2) Programmable Canvas (like A7 and A8; if you consider implementing noise or particles for the background, use this one)
        //// (3) Sky box (cubemap; if you want to load six background images for a skybox, use this one)
        //// (4) Sky sphere (if you want to implement a sky sphere, enlarge the size of the sphere to make it colver the entire scene and update its shaders for texture colors)
        //// By default, Option (2) (Buzz stars) is turned on, and all the other three are commented out.
        
        //// Background Option (1): Gradient color
        /*
        {
            auto bg = Add_Interactive_Object<OpenGLBackground>();
            bg->Set_Color(OpenGLColor(0.1f, 0.1f, 0.1f, 1.f), OpenGLColor(0.3f, 0.1f, .1f, 1.f));
            bg->Initialize();
        }
        */

        //// Background Option (2): Programmable Canvas
        //// By default, we load a GT buzz + a number of stars
        // {
        //     bgEffect = Add_Interactive_Object<OpenGLBgEffect>();
        //     bgEffect->Add_Shader_Program(OpenGLShaderLibrary::Get_Shader("stars"));
        //     bgEffect->Add_Texture("tex_buzz", OpenGLTextureLibrary::Get_Texture("buzz_color")); // bgEffect can also Add_Texture
        //     bgEffect->Initialize();
        // }
        
        //// Background Option (3): Sky box
        //// Here we provide a default implementation of a sky box; customize it for your own sky box

        {
            // from https://www.humus.name/index.php?page=Textures
            const std::vector<std::string> cubemap_files{
                "cubemap/posx.jpg",     //// + X
                "cubemap/negx.jpg",     //// - X
                "cubemap/posy.jpg",     //// + Y
                "cubemap/negy.jpg",     //// - Y
                "cubemap/posz.jpg",     //// + Z
                "cubemap/negz.jpg",     //// - Z 
            };
            OpenGLTextureLibrary::Instance()->Add_CubeMap_From_Files(cubemap_files, "cube_map");

            skybox = Add_Interactive_Object<OpenGLSkybox>();
            skybox->Add_Shader_Program(OpenGLShaderLibrary::Get_Shader("skybox"));
            skybox->Initialize();
        }

        //// Background Option (4): Sky sphere
        //// Here we provide a default implementation of a textured sphere; customize it for your own sky sphere
        /*
        {
            //// create object by reading an obj mesh
            auto sphere = Add_Obj_Mesh_Object("obj/sphere.obj");

            //// set object's transform
            Matrix4f t;
            t << 1, 0, 0, -1.5,
                0, 1, 0, -1,
                0, 0, 1, 0.5,
                0, 0, 0, 1;
            sphere->Set_Model_Matrix(t);

            //// set object's material
            sphere->Set_Ka(Vector3f(0.1, 0.1, 0.1));
            sphere->Set_Kd(Vector3f(0.7, 0.7, 0.7));
            sphere->Set_Ks(Vector3f(2, 2, 2));
            sphere->Set_Shininess(128);

            //// bind texture to object
            sphere->Add_Texture("tex_color", OpenGLTextureLibrary::Get_Texture("sphere_color"));
            sphere->Add_Texture("tex_normal", OpenGLTextureLibrary::Get_Texture("sphere_normal"));

            //// bind shader to object
            sphere->Add_Shader_Program(OpenGLShaderLibrary::Get_Shader("basic"));
        }
        */

        //// Here we load a bunny object with the basic shader to show how to add an object into the scene
        /*
        {
            //// create object by reading an obj mesh
            auto bunny = Add_Obj_Mesh_Object("obj/bunny.obj");

            //// set object's transform
            Matrix4f t;
            t << 1, 0, 0, 1.5,
                0, 1, 0, 0,
                0, 0, 1, 0,
                0, 0, 0, 1;
            bunny->Set_Model_Matrix(t);

            //// set object's material
            bunny->Set_Ka(Vector3f(0.1, 0.1, 0.1));
            bunny->Set_Kd(Vector3f(0.7, 0.7, 0.7));
            bunny->Set_Ks(Vector3f(2, 2, 2));
            bunny->Set_Shininess(128);

            //// bind texture to object
            bunny->Add_Texture("tex_color", OpenGLTextureLibrary::Get_Texture("bunny_color"));
            bunny->Add_Texture("tex_normal", OpenGLTextureLibrary::Get_Texture("bunny_normal"));

            //// bind shader to object
            bunny->Add_Shader_Program(OpenGLShaderLibrary::Get_Shader("basic"));
        }
        */

        //// Here we show an example of adding a mesh with noise-terrain (A6)
        {
            //// create object by reading an obj mesh
            auto terrain = Add_Obj_Mesh_Object("obj/plane.obj");

            //// set object's transform
            Matrix4f r, s, t;
            r << 1, 0, 0, 0,
                0, 0, 1, 0,
                0, -1, 0, 0,
                0, 0, 0, 1;
            // r << 0, -1, 0, 0,
            //     1, 0, 0, 0,
            //     0, 0, 1, 0,
            //     0, 0, 0, 1;
            s << 20, 0, 0, 0,
                0, 20, 0, 0,
                0, 0, 20, 0,
                0, 0, 0, 1;
            t << 1, 0, 0, -50,
                 0, 1, 0, -3,
                 0, 0, 1, 50,
                 0, 0, 0, 1;
            terrain->Set_Model_Matrix(t * s * r);

            //// set object's material
            terrain->Set_Ka(Vector3f(0.1f, 0.1f, 0.1f));
            terrain->Set_Kd(Vector3f(0.9f, 0.9f, 0.9f));
            terrain->Set_Ks(Vector3f(.01, .01, .01));
            terrain->Set_Shininess(128.f);

            //// bind shader to object (we do not bind texture for this object because we create noise for texture)
            terrain->Add_Shader_Program(OpenGLShaderLibrary::Get_Shader("terrain"));
            
            //// grass is gpu instanced
            {
                auto grass = Add_Obj_Mesh_Object("obj/sqad.obj");
                grass->instance_count = 150 * 150;   // must match GRASS_SIDE in grass.vert
                grass->Add_Texture("tex_color", OpenGLTextureLibrary::Get_Texture("grass"));
                grass->Add_Shader_Program(OpenGLShaderLibrary::Get_Shader("grass"));
            }

        }

        //// Glass building
        {
            const float scale = 0.85 / 3.0;
            Matrix4f building_t;
            building_t << scale, 0, 0, -3,
                          0, scale, 0, 5,
                          0, 0, scale, -180,
                          0, 0, 0, 1;

            //// frame: structure, trim and bas
            auto frame = Add_Obj_Mesh_Object("obj/glass_building_frame.obj");
            frame->Set_Model_Matrix(building_t);
            frame->Set_Ka(Vector3f(0.1, 0.1, 0.1));
            frame->Set_Kd(Vector3f(0.7, 0.7, 0.72));
            frame->Set_Ks(Vector3f(0.3, 0.3, 0.3));
            frame->Set_Shininess(16);
            frame->Add_Shader_Program(OpenGLShaderLibrary::Get_Shader("basic"));

            //// glass: window panes
            auto glass = Add_Obj_Mesh_Object("obj/glass_building_glass.obj");
            glass->Set_Model_Matrix(building_t);
            glass->Set_Ka(Vector3f(0.15, 0.28, 0.42));   // pane color = ka + 0.35 * kd in glass.frag
            glass->Set_Kd(Vector3f(0.5, 0.6, 0.8));
            glass->Set_Ks(Vector3f(0.1, 0.1, 0.1));     // no sun glint (glass.frag scales it by ks)
            glass->Set_Shininess(512);
            glass->Add_Shader_Program(OpenGLShaderLibrary::Get_Shader("glass"));   // reflects the skybox
        }

        // Glass building 2
        {
            const float scale = 1.0;
            Matrix4f building_t;
            building_t << -scale, 0, 0, -15,
                          0, scale, 0, 0,
                          0, 0, -scale, -250,
                          0, 0, 0, 1;

            //// frame: structure, trim and bas
            auto frame = Add_Obj_Mesh_Object("obj/cylinder_building_body.obj");
            frame->Set_Model_Matrix(building_t);
            frame->Set_Ka(Vector3f(0.1, 0.1, 0.1));
            frame->Set_Kd(Vector3f(0.7, 0.7, 0.72));
            frame->Set_Ks(Vector3f(0.3, 0.3, 0.3));
            frame->Set_Shininess(16);
            frame->Add_Shader_Program(OpenGLShaderLibrary::Get_Shader("basic"));

            //// glass: window panes
            auto glass = Add_Obj_Mesh_Object("obj/cylinder_building_windows.obj");
            glass->Set_Model_Matrix(building_t);
            glass->Set_Ka(Vector3f(0.15, 0.28, 0.42));   // pane color = ka + 0.35 * kd in glass.frag
            glass->Set_Kd(Vector3f(0.3, 0.4, 0.9));
            glass->Set_Ks(Vector3f(0.1, 0.1, 0.1));     // no sun glint (glass.frag scales it by ks)
            glass->Set_Shininess(512);
            glass->Add_Shader_Program(OpenGLShaderLibrary::Get_Shader("glass"));   // reflects the skybox
        }

        // Glass building 3 

        {
            const float scale = 0.5;
            const float angle = -45.0f * 3.14159265f / 180.0f;
            const float c = scale * cos(angle), s = scale * sin(angle);
            Matrix4f building_t;
            building_t << c, 0, s, 20,
                          0, scale, 0, 0,
                          -s, 0, c, -220,
                          0, 0, 0, 1;

            //// frame: structure, trim and bas
            auto frame = Add_Obj_Mesh_Object("obj/glass_building_tilted_frame.obj");
            frame->Set_Model_Matrix(building_t);
            frame->Set_Ka(Vector3f(0.1, 0.1, 0.1));
            frame->Set_Kd(Vector3f(0.7, 0.7, 0.72));
            frame->Set_Ks(Vector3f(0.3, 0.3, 0.3));
            frame->Set_Shininess(16);
            frame->Add_Shader_Program(OpenGLShaderLibrary::Get_Shader("basic"));

            //// glass: window panes
            auto glass = Add_Obj_Mesh_Object("obj/glass_building_tilted_glass.obj");
            glass->Set_Model_Matrix(building_t);
            glass->Set_Ka(Vector3f(0.15, 0.28, 0.42));   // pane color = ka + 0.35 * kd in glass.frag
            glass->Set_Kd(Vector3f(0.5, 0.6, 0.8));
            glass->Set_Ks(Vector3f(0.1, 0.1, 0.1));     // no sun glint (glass.frag scales it by ks)
            glass->Set_Shininess(512);
            glass->Add_Shader_Program(OpenGLShaderLibrary::Get_Shader("glass"));   // reflects the skybox
        }

        // TREES: row of trees behind the hill but in front of building
        // 3 models
        {
            // The numbers for sizes were measured from the .obj files; re-measure if a tree is re-exported or a new one was made, I am a blender novice so idrk how else to do this
            auto load_tree_model = [&](const std::string& name, int index, Vector3f center, Vector3f half_size, float height, float lowest_leaf) {
                auto trunk = Add_Obj_Mesh_Object("obj/" + name + ".obj");
                trunk->Add_Shader_Program(OpenGLShaderLibrary::Get_Shader("tree_bark"));
                auto leaves = Add_Obj_Mesh_Object("obj/" + name + "leaves.obj");
                leaves->Add_Shader_Program(OpenGLShaderLibrary::Get_Shader("tree_leaves"));

                // tree.vert places the trees; ka/kd/ks carry this model's numbers to it
                for (auto part : { trunk, leaves }) {
                    part->Set_Ka(center);
                    part->Set_Kd(half_size);
                    part->Set_Ks(Vector3f(height, lowest_leaf, (float)index));
                    part->instance_count = 48;   // 144 spots in the row / 3 models (see tree.vert)
                }
            };

            // The models, each picked the same amt. of times
            load_tree_model("5", 0, Vector3f(0.18f, 17.47f, 0.03f),  Vector3f(9.96f, 14.27f, 9.21f), 31.74f, 3.20f);   // tall black tupelo
            load_tree_model("2", 1, Vector3f(0.04f,  7.87f, -0.08f), Vector3f(3.72f,  4.47f, 3.83f), 12.34f, 3.40f);
            load_tree_model("1", 2, Vector3f(-0.11f, 6.70f, 0.17f),  Vector3f(5.79f,  5.33f, 5.64f), 12.03f, 1.37f);
        }

        //// Here we show an example of adding a transparent object with alpha blending
        //// This example will be useful if you implement objects such as tree leaves, grass blades, flower pedals, etc.
        //// Alpha blending will be turned on automatically if your texture has the alpha channel
        /*
        {
            //// create object by reading an obj mesh
            auto sqad = Add_Obj_Mesh_Object("obj/sqad.obj");

            //// set object's transform
            Matrix4f t;
            t << 1, 0, 0, -0.5,
                0, 1, 0, 0,
                0, 0, 1, 1.5,
                0, 0, 0, 1;
            sqad->Set_Model_Matrix(t);

            //// bind texture to object
            sqad->Add_Texture("tex_color", OpenGLTextureLibrary::Get_Texture("window_color"));

            //// bind shader to object
            sqad->Add_Shader_Program(OpenGLShaderLibrary::Get_Shader("blend"));
        }
        */

        //// Clouds: camera-facing billboards (sqad.obj quad) with cloudwide.png, far behind the building.
        {
            auto add_cloud = [&](const std::string& tex_name, float aspect, float x, float y, float z, float width) { // this was a attempt to have amny clouds, but one is enough! so we are good to keep this
                auto cloud = Add_Obj_Mesh_Object("obj/sqad.obj");

                float height = width / aspect;
                Matrix4f t;
                t << width, 0, 0, x - 0.5f * width,
                     0, height, 0, y,
                     0, 0, 1, z,
                     0, 0, 0, 1;
                cloud->Set_Model_Matrix(t);

                cloud->Add_Texture("tex_color", OpenGLTextureLibrary::Get_Texture(tex_name));
                cloud->Add_Shader_Program(OpenGLShaderLibrary::Get_Shader("cloud"));
            };

            add_cloud("cloudwide", 8000.f / 2248.f, 0.f, 0.f, -340.f, 360.f);   // wide base along the horizon
        }

        //// Here we show an example of adding a billboard particle with a star shape using alpha blending
        //// The billboard is rendered with its texture and is always facing the camera.
        //// This example will be useful if you plan to implement a CPU-based particle system.
        //// Fish: camera-facing billboards (sqad.obj quad) with a fish texture.
        //// flip = true mirrors the quad so the fish faces the other way.
        {
            auto add_fish = [&](const std::string& tex_name, float x, float y, float z, float size, bool flip) {
                auto sqad = Add_Obj_Mesh_Object("obj/sqad.obj");

                float sx = flip ? -size : size;
                Matrix4f t;
                t << sx, 0, 0, x,
                     0, size, 0, y,
                     0, 0, size, z,
                     0, 0, 0, 1;
                sqad->Set_Model_Matrix(t);

                sqad->Add_Texture("tex_color", OpenGLTextureLibrary::Get_Texture(tex_name));
                sqad->Add_Shader_Program(OpenGLShaderLibrary::Get_Shader("billboard"));
            };

            //// the two hand-placed fish
            add_fish("clownfish", 0, 0, 2.5, 1, false);
            add_fish("bluetang",  1, 0, 2.5, 1, false);

            //// a random school around them (fixed seed: same layout every run)
            //// Same safe area as the bubbles: within 18 units of the center the hills
            //// stay below y ~ 0.8, so fish starting at y = 1.5 never sit inside a hill.
            std::mt19937 rng(1151);
            std::uniform_real_distribution<float> angle_dist(0.0f, 6.2831853f);
            std::uniform_real_distribution<float> dist_dist(3.0f, 18.0f);
            std::uniform_real_distribution<float> height_dist(1.5f, 7.0f);
            std::uniform_real_distribution<float> size_dist(0.6f, 1.4f);
            std::bernoulli_distribution flip_dist(0.5);

            const int num_fish = 16;
            for (int i = 0; i < num_fish; i++) {
                const char* tex = (i % 2 == 0) ? "clownfish" : "bluetang";
                float a = angle_dist(rng);
                float d = dist_dist(rng);
                add_fish(tex, d * std::cos(a), height_dist(rng), d * std::sin(a), size_dist(rng), flip_dist(rng));
            }
        }

        //// Bubbles: each one is a unit sphere mesh, moved and scaled by its model matrix.
        //// bubble.frag reads the center and radius from that matrix, so only
        //// translation + uniform scale are allowed here.
        {
            auto add_bubble = [&](float x, float y, float z, float radius) {
                auto bubble = Add_Obj_Mesh_Object("obj/sphere.obj");

                Matrix4f t;
                t << radius, 0, 0, x,
                     0, radius, 0, y,
                     0, 0, radius, z,
                     0, 0, 0, 1;
                bubble->Set_Model_Matrix(t);

                //// the shader samples the skybox for reflections
                bubble->Add_Texture("skybox", OpenGLTextureLibrary::Get_Texture("cube_map"));
                bubble->Add_Shader_Program(OpenGLShaderLibrary::Get_Shader("bubble"));
            };

            //// the two hand-placed bubbles
            add_bubble(3, 2, -2, 1);
            add_bubble(-1, 1, -5, 1);

            //// a random smattering around them (fixed seed: same layout every run)
            //// Kept within 18 units of the center, where the hills stay below y ~ 0.8
            //// (they get taller further out), and at least y = 2 so even the biggest
            //// bubble (radius 0.9) floats above the ground instead of sinking into it.
            std::mt19937 rng(3451);
            std::uniform_real_distribution<float> angle_dist(0.0f, 6.2831853f);
            std::uniform_real_distribution<float> dist_dist(3.0f, 18.0f);
            std::uniform_real_distribution<float> height_dist(2.0f, 8.0f);
            std::uniform_real_distribution<float> radius_dist(0.25f, 0.9f);

            const int num_bubbles = 14;
            for (int i = 0; i < num_bubbles; i++) {
                float a = angle_dist(rng);
                float d = dist_dist(rng);
                add_bubble(d * std::cos(a), height_dist(rng), d * std::sin(a), radius_dist(rng));
            }
        }


        /*
        {
            //// create object by reading an obj mesh
            auto sqad = Add_Obj_Mesh_Object("obj/sqad.obj");

            //// set object's transform
            Matrix4f t;
            t << 1, 0, 0, -1,
                 0, 1, 0, 0,
                 0, 0, 1, 2.5,
                 0, 0, 0, 1;
            sqad->Set_Model_Matrix(t);

            //// bind texture to object
            sqad->Add_Texture("tex_color", OpenGLTextureLibrary::Get_Texture("grass"));

            //// bind shader to object
            sqad->Add_Shader_Program(OpenGLShaderLibrary::Get_Shader("billboard"));
        }
        */
        //// Here we show an example of shading (ray-tracing) a sphere with environment mapping
        /*
        {
            //// create object by reading an obj mesh
            auto sphere2 = Add_Obj_Mesh_Object("obj/sphere.obj");

            //// set object's transform
            Matrix4f t;
            t << .6, 0, 0, 0,
                0, .6, 0, -.5,
                0, 0, .6, 1,
                0, 0, 0, 1;
            sphere2->Set_Model_Matrix(t);

            //// bind shader to object
            sphere2->Add_Shader_Program(OpenGLShaderLibrary::Get_Shader("environment")); // bind shader to object
        }
        */

        //// Here we create a mesh object with two triangle specified using a vertex array and a triangle array.
        //// This is an example showing how to create a mesh object without reading an .obj file. 
        //// If you are creating your own L-system, you may use this function to visualize your mesh.
        /*
        {
            std::vector<Vector3> vertices = { Vector3(0.5, 0, 0), Vector3(1, 0, 0), Vector3(1, 1, 0), Vector3(0, 1, 0) };
            std::vector<Vector3i> elements = { Vector3i(0, 1, 2), Vector3i(0, 2, 3) };
            auto obj = Add_Tri_Mesh_Object(vertices, elements);
            // ! you can also set uvs 
            obj->mesh.Uvs() = { Vector2(0, 0), Vector2(1, 0), Vector2(1, 1), Vector2(0, 1) };

            Matrix4f t;
            t << 1, 0, 0, -0.5,
                0, 1, 0, -1.5,
                0, 0, 1, 0,
                0, 0, 0, 1;

            obj->Set_Model_Matrix(t);

            obj->Add_Texture("tex_color", OpenGLTextureLibrary::Get_Texture("buzz_color"));

            obj->Add_Shader_Program(OpenGLShaderLibrary::Get_Shader("basic"));
        }
        */

        //// This for-loop updates the rendering model for each object on the list
        for (auto &mesh_obj : mesh_object_array){
            Set_Polygon_Mode(mesh_obj, PolygonMode::Fill);
            Set_Shading_Mode(mesh_obj, ShadingMode::TexAlpha);
            mesh_obj->Set_Data_Refreshed();
            mesh_obj->Initialize();
        }
        Toggle_Play();
    }

    //// add mesh object by reading an .obj file
    OpenGLTriangleMesh *Add_Obj_Mesh_Object(std::string obj_file_name)
    {
        auto mesh_obj = Add_Interactive_Object<OpenGLTriangleMesh>();
        Array<std::shared_ptr<TriangleMesh<3>>> meshes;
        // Obj::Read_From_Obj_File(obj_file_name, meshes);
        Obj::Read_From_Obj_File_Discrete_Triangles(obj_file_name, meshes);

        mesh_obj->mesh = *meshes[0];
        std::cout << "load tri_mesh from obj file, #vtx: " << mesh_obj->mesh.Vertices().size() << ", #ele: " << mesh_obj->mesh.Elements().size() << std::endl;

        mesh_object_array.push_back(mesh_obj);
        return mesh_obj;
    }

    //// add mesh object by reading an array of vertices and an array of elements
    OpenGLTriangleMesh* Add_Tri_Mesh_Object(const std::vector<Vector3>& vertices, const std::vector<Vector3i>& elements)
    {
        auto obj = Add_Interactive_Object<OpenGLTriangleMesh>();
        mesh_object_array.push_back(obj);
        // set up vertices and elements
        obj->mesh.Vertices() = vertices;
        obj->mesh.Elements() = elements;

        return obj;
    }

    //// Go to next frame
    virtual void Toggle_Next_Frame()
    {
        for (auto &mesh_obj : mesh_object_array)
            mesh_obj->setTime(GLfloat(clock() - startTime) / CLOCKS_PER_SEC);

        if (bgEffect){
            bgEffect->setResolution((float)Win_Width(), (float)Win_Height());
            bgEffect->setTime(GLfloat(clock() - startTime) / CLOCKS_PER_SEC);
            bgEffect->setFrame(frame++);
        }

        if (skybox){
            skybox->setTime(GLfloat(clock() - startTime) / CLOCKS_PER_SEC);
        }

        //// See far enough for the distant building. The framework sets the far clip
        //// plane to 10 x camera distance (100 by default) and resets it on every zoom,
        //// so override it each frame. Only a9 is affected (src/ is shared).
        opengl_window->farclip = 1000.f;

        OpenGLViewer::Toggle_Next_Frame();
    }

    virtual void Run()
    {
        OpenGLViewer::Run();
    }
};

int main(int argc, char *argv[])
{
    MyDriver driver;
    driver.Initialize();
    driver.Run();
}

#endif