#version 330 core

/*default camera matrices. do not modify.*/
layout(std140) uniform camera {
    mat4 projection;	/*camera's projection matrix*/
    mat4 view;			/*camera's view matrix*/
    mat4 pvm;			/*camera's projection*view*model matrix*/
    mat4 ortho;			/*camera's ortho projection matrix*/
    vec4 position;		/*camera's position in world space*/
};

uniform mat4 model;		/*model matrix*/

/*input variables*/
layout(location = 0) in vec4 pos;			/*vertex position (unit sphere)*/

/*output variables*/
out vec3 vtx_position;          // world space position on the proxy mesh
flat out vec3 sph_center;       // sphere center in world space
flat out float sph_radius;      // true sphere radius in world space

void main() {
    sph_center = (model * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
    sph_radius = length(model[0].xyz);              // uniform scale only

    // Enlarge slightly
    vec4 worldPos = model * vec4(pos.xyz * 1.01, 1.0);
    vtx_position = worldPos.xyz;

    gl_Position = projection * view * worldPos;     // same as pvm * worldPos (pvm = projection * view)
}
